"""Collectable by pytest; runnable with unittest when pytest is unavailable."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))
import common  # noqa: E402
import git_flow as flow  # noqa: E402
import validation  # noqa: E402


def args(**values):
    defaults = dict(number=None, title=None, body=None, kind="feature", slug=None,
                    commit_plan=None, phase="release", branch=None, recovery_sha=None,
                    pr_body=None, release_body=None, label=None, merge=False)
    defaults.update(values)
    return SimpleNamespace(**defaults)


class GitFlowTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.repo = Path(self.tmp.name) / "transporte"
        self.repo.mkdir()
        self.git("init", "-b", "develop")
        self.git("config", "user.name", "Test")
        self.git("config", "user.email", "test@example.org")
        (self.repo / "README.md").write_text("initial\n")
        self.git("add", "README.md")
        self.git("commit", "-m", "initial")
        self.git("remote", "add", "origin", "https://github.com/fransogrt/transporte.git")

    def git(self, *parts):
        return subprocess.run(["git", *parts], cwd=self.repo, text=True,
                               capture_output=True, check=True).stdout.strip()

    def test_wiki_frontmatter_matches_current_model(self):
        wiki = self.repo / "agents_wiki"
        wiki.mkdir()
        page = wiki / "ADR.md"
        index = wiki / "index.md"
        page.write_text("---\ndescription: Decisiones vigentes.\n---\n\n# Decisiones\n")
        index.write_text("# Wiki\n")
        files = ["agents_wiki/ADR.md", "agents_wiki/index.md"]
        self.assertEqual(validation.check_frontmatter(self.repo, files)["status"], "PASS")
        for invalid in (
            "---\ntype: decision\ndescription: Decisiones.\n---\n\n# Decisiones\n",
            "---\ndescription: Razón: decisiones.\n---\n\n# Decisiones\n",
            "---\ndescription: Decisiones.\ndescription: Duplicada.\n---\n\n# Decisiones\n",
        ):
            page.write_text(invalid)
            self.assertEqual(validation.check_frontmatter(self.repo, files)["status"], "FAIL")
        page.write_text("---\ndescription: 'Razón: decisiones.'\n---\n\n# Decisiones\n")
        self.assertEqual(validation.check_frontmatter(self.repo, files)["status"], "PASS")
        index.write_text("---\ndescription: No va aquí.\n---\n\n# Wiki\n")
        self.assertEqual(validation.check_frontmatter(self.repo, files)["status"], "FAIL")

    def test_branch_name(self):
        self.assertEqual(common.work_branch("feature", "Calcular rutas", 12), "feature/12-calcular-rutas")
        self.assertEqual(common.work_branch("feature", "Git Skill"), "feature/git-skill")

    def test_branch_rejects_bad_type(self):
        with self.assertRaises(common.Blocked):
            common.work_branch("release", "bad")

    def test_permanent_branches_rejected(self):
        for name in ("main", "develop", "release"):
            with self.assertRaises(common.Blocked):
                common.require_work_branch(name)

    def test_wrong_repository_rejected(self):
        self.git("remote", "set-url", "origin", "https://github.com/elsewhere/else.git")
        with self.assertRaises(common.Blocked):
            common.verify_repo(self.repo)

    def test_develop_dirty_blocks_branch(self):
        (self.repo / "README.md").write_text("changed\n")
        with self.assertRaises(common.Blocked):
            flow.plan("branch-start", self.repo, args(slug="new"))

    def test_branch_start_plan_has_no_mutation(self):
        with patch.object(flow, "remote_sha", return_value="a" * 40):
            data = flow.plan("branch-start", self.repo, args(slug="new"))
        self.assertEqual(data["status"], "PENDING")
        self.assertFalse(flow.exists_ref(self.repo, "refs/heads/feature/new"))
        self.assertEqual(data["affectedBranches"], ["feature/new"])

    def test_issue_start_rejects_closed_issue(self):
        with patch.object(flow, "gh_json", return_value={"state": "CLOSED", "title": "x", "url": "u"}):
            with self.assertRaises(common.Blocked):
                flow.plan("issue-start", self.repo, args(number="12"))

    def test_duplicate_issue_number_invalid(self):
        for value in ("0", "-2", "abc", "12x"):
            with self.assertRaises(common.Blocked):
                common.issue_number(value)

    def test_commit_plan_rejects_duplicate_file(self):
        self.git("switch", "-c", "feature/example")
        (self.repo / "README.md").write_text("changed\n")
        path = self.repo / "plan.json"
        path.write_text(json.dumps({"commits": [
            {"message": "feat: first", "files": ["README.md"]},
            {"message": "feat: second", "files": ["README.md"]}]}))
        with self.assertRaises(common.Blocked):
            flow.commit_plan(self.repo, str(path))

    def test_commit_plan_rejects_sensitive_file(self):
        self.git("switch", "-c", "feature/example")
        (self.repo / ".env").write_text("DB_PASSWORD=${DB_PASSWORD}\n")
        path = self.repo / "plan.json"
        path.write_text(json.dumps({"commits": [{"message": "feat: unsafe",
                                               "files": [".env"]}]}))
        with self.assertRaises(common.Blocked):
            flow.commit_plan(self.repo, str(path))

    def test_real_secret_rejected_placeholder_accepted(self):
        self.git("switch", "-c", "feature/example")
        (self.repo / "config.txt").write_text("password=${DB_PASSWORD}\n")
        self.git("add", "config.txt")
        flow.scan_staged(self.repo)
        (self.repo / "config.txt").write_text("password=" + "R8sK2zQ7mN4pT9vX" + "3aB6cD1eF5gH\n")
        self.git("add", "config.txt")
        with self.assertRaises(common.Blocked):
            flow.scan_staged(self.repo)

    def test_pending_check_blocks_merge(self):
        response = dict(headRefOid="a", baseRefName="develop", isDraft=False,
                        reviewDecision="APPROVED", mergeStateStatus="CLEAN",
                        statusCheckRollup=[{"context": "validate-branch", "state": "PENDING"}])
        rules = [{"type": "pull_request", "parameters": {"required_approving_review_count": 1}},
                 {"type": "required_status_checks", "parameters": {"required_status_checks": [{"context": "validate-branch"}]}}]
        with patch.object(common, "gh_json", side_effect=[rules, response]):
            with self.assertRaises(common.Blocked):
                common.merge_gate(self.repo, 1, "a", "develop")

    def test_missing_approval_blocks_merge(self):
        response = dict(headRefOid="a", baseRefName="develop", isDraft=False,
                        reviewDecision="REVIEW_REQUIRED", mergeStateStatus="CLEAN",
                        statusCheckRollup=[{"context": "validate-branch", "state": "SUCCESS"}])
        with patch.object(common, "gh_json", side_effect=[[{"type": "pull_request", "parameters": {"required_approving_review_count": 1}}], response]):
            with self.assertRaises(common.Blocked):
                common.merge_gate(self.repo, 1, "a", "develop")

    def test_old_review_sha_blocks_merge(self):
        response = dict(headRefOid="old", baseRefName="develop", isDraft=False,
                        reviewDecision="APPROVED", mergeStateStatus="CLEAN",
                        statusCheckRollup=[{"context": "validate-branch", "state": "SUCCESS"}])
        with patch.object(common, "gh_json", side_effect=[[{"type": "pull_request", "parameters": {"required_approving_review_count": 1}}], response]):
            with self.assertRaises(common.Blocked):
                common.merge_gate(self.repo, 1, "new", "develop")

    def test_failed_required_check_blocks_merge(self):
        response = dict(headRefOid="a", baseRefName="develop", isDraft=False,
                        reviewDecision="APPROVED", mergeStateStatus="CLEAN",
                        statusCheckRollup=[{"context": "validate-branch", "state": "FAILURE"}])
        rules = [{"type": "pull_request", "parameters": {"required_approving_review_count": 1}},
                 {"type": "required_status_checks", "parameters": {"required_status_checks": [{"context": "validate-branch"}]}}]
        with patch.object(common, "gh_json", side_effect=[rules, response]):
            with self.assertRaises(common.Blocked):
                common.merge_gate(self.repo, 1, "a", "develop")

    def test_zero_required_approvals_accepts_clean_pr(self):
        response = dict(headRefOid="a", baseRefName="develop", isDraft=False,
                        reviewDecision=None, mergeStateStatus="CLEAN",
                        statusCheckRollup=[{"context": "validate-branch", "state": "SUCCESS"}])
        rules = [{"type": "pull_request", "parameters": {"required_approving_review_count": 0}},
                 {"type": "required_status_checks", "parameters": {"required_status_checks": [{"context": "validate-branch"}]}}]
        with patch.object(common, "gh_json", side_effect=[rules, response]):
            self.assertEqual(common.merge_gate(self.repo, 1, "a", "develop"), response)

    def test_missing_required_check_blocks_merge(self):
        response = dict(headRefOid="a", baseRefName="develop", isDraft=False,
                        reviewDecision=None, mergeStateStatus="CLEAN", statusCheckRollup=[])
        rules = [{"type": "required_status_checks", "parameters": {"required_status_checks": [{"context": "validate-branch"}]}}]
        with patch.object(common, "gh_json", side_effect=[rules, response]):
            with self.assertRaises(common.Blocked):
                common.merge_gate(self.repo, 1, "a", "develop")

    def test_linear_history_blocks_promotion(self):
        with patch.object(flow, "gh_json", return_value=[{"type": "required_linear_history"}]):
            with self.assertRaises(common.Blocked):
                flow.merge_method_allowed(self.repo, "release", "merge")

    def test_squash_ruleset_accepted(self):
        with patch.object(flow, "gh_json", return_value=[{"type": "pull_request",
                      "parameters": {"allowed_merge_methods": ["squash"]}}]):
            flow.merge_method_allowed(self.repo, "develop", "squash")

    def test_plan_id_changes_with_head(self):
        one = flow.result("branch-start", self.repo, "PENDING")
        self.git("commit", "--allow-empty", "-m", "next")
        two = flow.result("branch-start", self.repo, "PENDING")
        self.assertNotEqual(flow.digest(one), flow.digest(two))

    def test_worktree_untracked_and_ignored_detected(self):
        (self.repo / ".gitignore").write_text("secret.tmp\n")
        self.git("add", ".gitignore")
        self.git("commit", "-m", "ignore")
        (self.repo / "secret.tmp").write_text("user data")
        self.assertTrue(common.status(self.repo, ignored=True))

    def test_recover_requires_commit_sha(self):
        with self.assertRaises(common.Blocked):
            flow.plan("recover", self.repo, args(recovery_sha="not-a-sha"))

    def test_fake_gh_cli(self):
        bin_dir = Path(self.tmp.name) / "bin"
        bin_dir.mkdir()
        fake = bin_dir / "gh"
        fake.write_text("#!/usr/bin/env python3\nimport json\nprint(json.dumps({'projects': []}))\n")
        fake.chmod(0o755)
        with patch.dict(os.environ, PATH=f"{bin_dir}:{os.environ['PATH']}"):
            self.assertEqual(common.gh_json(self.repo, "project", "list", "--format", "json"), {"projects": []})

    def test_existing_worktree_blocks_wrong_target(self):
        self.git("worktree", "add", "-b", "feature/existing", str(Path(self.tmp.name) / "other"))
        with patch.object(flow, "remote_sha", return_value="a" * 40):
            data = flow.plan("branch-start", self.repo, args(slug="existing"))
            with patch.object(flow, "plan", return_value=data):
                with self.assertRaises(common.Blocked):
                    flow.execute(data, self.repo, args(slug="existing"))

    def test_partial_update_keeps_conflict(self):
        self.git("switch", "-c", "feature/conflict")
        data = flow.result("update", self.repo, "PENDING", approvalId="id", remoteSha="a")
        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "remote_sha", return_value="a"), \
             patch.object(flow, "git", side_effect=["", common.Blocked("conflict")]):
            with self.assertRaises(common.Blocked) as caught:
                flow.execute(data, self.repo, args())
        self.assertTrue(caught.exception.partial)

    def test_push_rejection_stops_pr_creation(self):
        self.git("switch", "-c", "feature/example")
        data = flow.result("issue-finish", self.repo, "PENDING", approvalId="id",
                           issue=12, remoteSha="a", prHeadSha=None)
        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "remote_sha", return_value="a"), \
             patch.object(flow, "git", side_effect=common.Blocked("push rejected")), \
             patch.object(flow, "gh") as gh_mock:
            with self.assertRaises(common.Blocked):
                flow.execute(data, self.repo, args(pr_body="verified"))
            gh_mock.assert_not_called()

    def test_duplicate_pr_blocks_issue_finish(self):
        self.git("switch", "-c", "feature/example")
        with patch.object(flow, "prs", return_value=[{"number": 1}, {"number": 2}]):
            with self.assertRaises(common.Blocked):
                flow.plan("issue-finish", self.repo, args(number="12"))

    def test_two_publication_phases(self):
        self.assertEqual(args(phase="release").phase, "release")
        for phase, expected in (("release", ["develop", "release"]),
                                ("main", ["release", "main"])):
            with patch.object(flow, "gh_json", side_effect=[{"mergeCommitAllowed": True}, [], []]), \
                 patch.object(flow, "merge_method_allowed"), \
                 patch.object(flow, "prs", return_value=[]), \
                 patch.object(flow, "remote_sha", return_value="a" * 40):
                data = flow.plan("publish", self.repo, args(phase=phase, release_body="verified"))
            self.assertEqual(data["affectedBranches"], expected)

    def test_cleanup_after_squash_keeps_backup(self):
        self.git("switch", "-c", "feature/12-example")
        self.git("commit", "--allow-empty", "-m", "feat: example")
        feature_sha = self.git("rev-parse", "HEAD")
        self.git("switch", "develop")
        develop_sha = self.git("rev-parse", "HEAD")
        self.git("update-ref", "refs/remotes/origin/develop", develop_sha)
        data = flow.result("cleanup", self.repo, "PENDING", approvalId="id",
                           affectedBranches=["feature/12-example"], remoteSha=develop_sha,
                           remoteBranchSha=None)
        actual_git = flow.git

        def fake_git(cwd, *parts):
            if parts[:1] == ("ls-remote",):
                return ""
            if parts[:1] == ("fetch",):
                return ""
            return actual_git(cwd, *parts)

        def fake_gh_json(cwd, *parts):
            if parts[:2] == ("pr", "list"):
                return [{"headRefOid": feature_sha, "mergeCommit": {"oid": develop_sha}, "number": 1}]
            return {"url": "https://github.com/fransogrt/transporte/issues/12", "state": "CLOSED"}

        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "remote_sha", return_value=develop_sha), \
             patch.object(flow, "git", side_effect=fake_git), \
             patch.object(flow, "gh_json", side_effect=fake_gh_json), \
             patch.object(flow, "project_state"):
            outcome = flow.execute(data, self.repo, args(number="12", branch="feature/12-example"))
        self.assertEqual(outcome["status"], "PASS")
        self.assertFalse(flow.exists_ref(self.repo, "refs/heads/feature/12-example"))
        self.assertTrue(flow.exists_ref(self.repo, f"refs/heads/backup/feature-12-example-{feature_sha[:12]}"))

    def test_cleanup_keeps_dirty_worktree(self):
        self.git("worktree", "add", "-b", "feature/12-example", str(Path(self.tmp.name) / "other"))
        linked = Path(self.tmp.name) / "other"
        (linked / "private.txt").write_text("user data")
        feature_sha = self.git("rev-parse", "feature/12-example")
        develop_sha = self.git("rev-parse", "HEAD")
        self.git("update-ref", "refs/remotes/origin/develop", develop_sha)
        data = flow.result("cleanup", self.repo, "PENDING", approvalId="id",
                           affectedBranches=["feature/12-example"], remoteSha=develop_sha,
                           remoteBranchSha=None)
        actual_git = flow.git

        def fake_git(cwd, *parts):
            if parts[:1] == ("ls-remote",):
                return ""
            if parts[:1] == ("fetch",):
                return ""
            return actual_git(cwd, *parts)

        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "remote_sha", return_value=develop_sha), \
             patch.object(flow, "git", side_effect=fake_git), \
             patch.object(flow, "gh_json", side_effect=[
                 [{"headRefOid": feature_sha, "mergeCommit": {"oid": develop_sha}, "number": 1}],
                 {"url": "https://github.com/fransogrt/transporte/issues/12", "state": "CLOSED"}]), \
             patch.object(flow, "project_state") as project_mock:
            with self.assertRaises(common.Blocked):
                flow.execute(data, self.repo, args(number="12", branch="feature/12-example"))
            project_mock.assert_not_called()
        self.assertTrue(linked.joinpath("private.txt").exists())
        self.assertTrue(flow.exists_ref(self.repo, "refs/heads/feature/12-example"))


if __name__ == "__main__":
    unittest.main()
