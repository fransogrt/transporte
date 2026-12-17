"""Collectable by pytest; runnable with unittest when pytest is unavailable."""
import json
import os
import subprocess
import sys
import tempfile
import unittest
from contextlib import contextmanager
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
                     pr_body=None, release_body=None, label=None, parent=None,
                     blocked_by=None, merge=False)
    defaults.update(values)
    return SimpleNamespace(**defaults)


class GitFlowTests(unittest.TestCase):
    @contextmanager
    def issue_environment(self, remotes="", linked=()):
        original_git = flow.git
        def fake_git(cwd, *parts):
            return remotes if parts[:1] == ("ls-remote",) else original_git(cwd, *parts)
        with patch.object(flow, "git", side_effect=fake_git), \
             patch.object(flow, "remote_sha", return_value=self.git("rev-parse", "HEAD")), \
             patch.object(flow, "gh_json", return_value={
                 "state": "OPEN", "title": "Example", "url": "https://github.com/fransogrt/transporte/issues/12",
                 "blockedBy": []}), \
             patch.object(flow, "project", return_value={}), \
             patch.object(flow, "project_option"), \
             patch.object(flow, "project_state"), \
             patch.object(flow, "linked_branch", return_value=False), \
             patch.object(flow, "linked_branches", return_value=list(linked)):
            yield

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

    def test_maven_validation_uses_back_directory(self):
        project = self.repo / "back"
        project.mkdir()
        (project / "pom.xml").write_text("<project/>\n")
        with patch.object(validation.shutil, "which", return_value="/usr/bin/mvn"), \
             patch.object(validation, "run_check", return_value={
                 "name": "maven-verify", "status": "PASS"
             }) as run_check:
            results = validation.checks(self.repo, ["back/pom.xml"])
        self.assertEqual(results[1]["status"], "PASS")
        run_check.assert_called_once_with("maven-verify", ["mvn", "verify"], project, 600)
        self.assertEqual(
            validation.checks(self.repo, ["agents_wiki/backend/arquitectura.md"])[1]["status"],
            "NOT_APPLICABLE",
        )

    def web_project(self):
        project = self.repo / "web"
        project.mkdir()
        (project / "package.json").write_text(
            json.dumps({"scripts": {"test": "ng test", "build": "ng build"}}))
        return project

    def frontend_results(self, paths):
        return [item for item in validation.checks(self.repo, paths)
                if item["name"] == "frontend" or item["name"].startswith("npm:")]

    def test_npm_validation_uses_web_directory(self):
        project = self.web_project()
        (project / "node_modules").mkdir()
        # Cada comprobación refleja el resultado de su propia ejecución.
        real = {"npm:test": {"name": "npm:test", "status": "FAIL", "command": ["npm", "run", "test"], "exitCode": 1},
                "npm:build": {"name": "npm:build", "status": "PASS", "command": ["npm", "run", "build"], "exitCode": 0}}
        with patch.object(validation.shutil, "which", return_value="/usr/bin/npm"), \
             patch.object(validation, "run_check", side_effect=list(real.values())) as run_check:
            results = validation.checks(self.repo, ["web/src/app/app.ts"])
        self.assertEqual([call.args for call in run_check.call_args_list], [
            ("npm:test", ["npm", "run", "test"], project, 600),
            ("npm:build", ["npm", "run", "build"], project, 600)])
        npm = [item for item in results if item["name"].startswith("npm:")]
        self.assertEqual([item["name"] for item in npm],
                         ["npm:lint", "npm:test", "npm:build", "npm:test:api", "npm:test:e2e"])
        self.assertEqual([item for item in npm if item["name"] in real], list(real.values()))
        self.assertEqual([item["status"] for item in npm if item["name"] not in real],
                         ["NOT_CONFIGURED"] * 3)
        self.assertEqual({item["name"]: item["status"] for item in results if not item["name"].startswith("npm:")},
                         {"wiki-frontmatter": "NOT_APPLICABLE", "maven-verify": "NOT_APPLICABLE",
                          "docker-compose-config": "NOT_APPLICABLE"})

    def test_maven_and_npm_validations_use_their_own_directories(self):
        back = self.repo / "back"
        back.mkdir()
        (back / "pom.xml").write_text("<project/>\n")
        web = self.web_project()
        (web / "node_modules").mkdir()
        tools = {"mvn": "/usr/bin/mvn", "npm": "/usr/bin/npm"}
        with patch.object(validation.shutil, "which", side_effect=tools.get), \
             patch.object(validation, "run_check", side_effect=lambda name, argv, cwd, timeout: {
                 "name": name, "status": "PASS"}) as run_check:
            validation.checks(self.repo, ["back/pom.xml", "web/src/app/app.ts"])
        self.assertEqual([call.args for call in run_check.call_args_list], [
            ("maven-verify", ["mvn", "verify"], back, 600),
            ("npm:test", ["npm", "run", "test"], web, 600),
            ("npm:build", ["npm", "run", "build"], web, 600)])

    def test_npm_validation_not_applicable_without_web_changes(self):
        project = self.web_project()
        (project / "node_modules").mkdir()
        with patch.object(validation.shutil, "which", return_value="/usr/bin/npm"), \
             patch.object(validation, "run_check") as run_check:
            for paths in (["README.md"], ["agents_wiki/frontend/arquitectura.md"],
                          ["frontend/package.json"], ["webhook/x.md"]):
                with self.subTest(paths=paths):
                    self.assertEqual(self.frontend_results(paths),
                                     [{"name": "frontend", "status": "NOT_APPLICABLE"}])
        run_check.assert_not_called()

    def test_npm_validation_pending_without_npm_or_dependencies(self):
        project = self.web_project()
        (project / "node_modules").mkdir()
        pending = {"name": "frontend", "status": "PENDING", "reason": "npm o dependencias locales ausentes"}
        with patch.object(validation, "run_check") as run_check:
            with patch.object(validation.shutil, "which", return_value=None):
                self.assertEqual(self.frontend_results(["web/src/app/app.ts"]), [pending])
            (project / "node_modules").rmdir()
            with patch.object(validation.shutil, "which", return_value="/usr/bin/npm"):
                self.assertEqual(self.frontend_results(["web/src/app/app.ts"]), [pending])
                (project / "package.json").unlink()
                self.assertEqual(self.frontend_results(["web/src/app/app.ts"]),
                                 [{"name": "frontend", "status": "NOT_CONFIGURED"}])
        run_check.assert_not_called()

    def test_commit_runs_npm_checks_for_web_changes(self):
        self.git("switch", "-c", "fix/example")
        project = self.web_project()
        (project / "src").mkdir()
        (project / "src" / "main.ts").write_text("console.log('cambio')\n")
        path = self.repo / "plan.json"
        path.write_text(json.dumps({"commits": [
            {"message": "fix: ajusta la web", "files": ["web/src/main.ts"]}]}))
        options = args(commit_plan=str(path))
        statuses = {"npm:test": "FAIL", "npm:build": "PASS"}

        def which(name):
            # shutil.which es global: scan_staged consulta también gitleaks.
            return "/usr/bin/npm" if name == "npm" else None

        def run_check(name, argv, cwd, timeout):
            return {"name": name, "status": statuses[name],
                    "exitCode": 0 if statuses[name] == "PASS" else 1}

        with patch.object(validation.shutil, "which", side_effect=which), \
             patch.object(validation, "run_check", side_effect=run_check) as mocked:
            blocked = flow.execute(flow.plan("commit", self.repo, options), self.repo, options)
            self.assertEqual(blocked["status"], "BLOCKED")
            self.assertIn({"name": "frontend", "status": "PENDING", "reason": "npm o dependencias locales ausentes"},
                          blocked["validations"])
            mocked.assert_not_called()
            self.assertEqual(self.git("log", "-1", "--format=%s"), "initial")
            (project / "node_modules").mkdir()
            failed = flow.execute(flow.plan("commit", self.repo, options), self.repo, options)
            self.assertEqual(failed["status"], "FAIL")
            self.assertEqual([item for item in failed["validations"] if item["name"] in statuses], [
                {"name": "npm:test", "status": "FAIL", "exitCode": 1},
                {"name": "npm:build", "status": "PASS", "exitCode": 0}])
            self.assertEqual(self.git("log", "-1", "--format=%s"), "initial")
            statuses["npm:test"] = "PASS"
            mocked.reset_mock()
            outcome = flow.execute(flow.plan("commit", self.repo, options), self.repo, options)
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual([call.args for call in mocked.call_args_list], [
            ("npm:test", ["npm", "run", "test"], project, 600),
            ("npm:build", ["npm", "run", "build"], project, 600)])
        npm = {item["name"]: item["status"] for item in outcome["validations"]
               if item["name"].startswith("npm:")}
        self.assertEqual(npm, {"npm:lint": "NOT_CONFIGURED", "npm:test": "PASS", "npm:build": "PASS",
                               "npm:test:api": "NOT_CONFIGURED", "npm:test:e2e": "NOT_CONFIGURED"})
        self.assertEqual(self.git("log", "-1", "--format=%s"), "fix: ajusta la web")
        self.assertEqual(self.git("diff-tree", "--no-commit-id", "--name-only", "-r", "HEAD"), "web/src/main.ts")

    def test_branch_name(self):
        self.assertEqual(common.work_branch("feature", "Calcular rutas"), "feature/calcular-rutas")
        self.assertEqual(common.work_branch("feature", "Git Skill"), "feature/git-skill")

    def test_approval_classes_match_policy(self):
        for op in ("branch-start", "issue-create", "issue-start", "update", "commit", "recover"):
            self.assertEqual(flow.approval_class(op), "directa")
        self.assertEqual(flow.approval_class("issue-finish"), "explícita")
        for op in ("cleanup", "publish"):
            self.assertEqual(flow.approval_class(op), "reforzada")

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
        self.assertEqual(data["approval"], "directa")
        self.assertFalse(flow.exists_ref(self.repo, "refs/heads/feature/new"))
        self.assertEqual(data["affectedBranches"], ["feature/new"])

    def test_issue_start_rejects_closed_issue(self):
        with patch.object(flow, "gh_json", return_value={"state": "CLOSED", "title": "x", "url": "u"}):
            with self.assertRaises(common.Blocked):
                flow.plan("issue-start", self.repo, args(number="12"))

    def test_issue_create_plans_existing_labels_and_relations(self):
        def fake_json(cwd, *parts):
            if parts[:2] == ("project", "field-list"):
                return {"fields": [{"name": "Status", "id": "field", "options": [{"name": "Todo", "id": "todo"}]}]}
            if parts[:2] == ("label", "list"):
                return [{"name": "enhancement"}, {"name": "backend"}]
            if parts[:2] == ("issue", "list"):
                return []
            if parts[:2] == ("issue", "view"):
                number = int(parts[2])
                return {"number": number, "state": "OPEN", "url": f"https://github.com/fransogrt/transporte/issues/{number}"}
            raise AssertionError(parts)

        with patch.object(flow, "project", return_value={"number": 1, "id": "project"}), \
             patch.object(flow, "gh_json", side_effect=fake_json), \
             patch.object(flow, "gh") as mutation:
            data = flow.plan("issue-create", self.repo, args(title="Delivery", body="Tasks",
                                                              label=["enhancement", "backend"],
                                                              parent="10", blocked_by=["11"]))
        self.assertEqual(data["status"], "PENDING")
        self.assertEqual(data["parent"], 10)
        self.assertEqual(data["blockedBy"], [11])
        self.assertEqual(data["labels"], ["backend", "enhancement"])
        mutation.assert_not_called()

    def test_issue_create_rejects_unknown_label_and_closed_parent(self):
        with patch.object(flow, "project", return_value={"number": 1, "id": "project"}), \
             patch.object(flow, "project_option", return_value=({}, {})), \
             patch.object(flow, "gh_json", return_value=[]):
            with self.assertRaises(common.Blocked):
                flow.plan("issue-create", self.repo, args(title="A", body="B", label=["missing"]))
        with patch.object(flow, "project", return_value={"number": 1, "id": "project"}), \
             patch.object(flow, "project_option", return_value=({}, {})), \
             patch.object(flow, "gh_json", side_effect=[[], {"number": 10, "url": "url", "state": "CLOSED"}]):
            with self.assertRaises(common.Blocked):
                flow.plan("issue-create", self.repo, args(title="A", body="B", parent="10"))

    def test_issue_create_reuses_issue_and_adds_missing_relationships(self):
        data = flow.result("issue-create", self.repo, "PENDING", approvalId="approved",
                           existingIssue=20, parent=10, blockedBy=[11],
                           missingBlockedBy=[11], missingLabels=["enhancement"],
                           labels=["enhancement"], projectTarget="Todo")
        states = [{"number": 20, "url": "url", "parent": None, "blockedBy": []}]
        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "issue_details", side_effect=states), \
             patch.object(flow, "gh") as gh_mock, \
             patch.object(flow, "project_state") as project_mock:
            outcome = flow.execute(data, self.repo, args(title="A", body="B"))
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(gh_mock.call_count, 3)
        self.assertEqual(gh_mock.call_args_list[0].args[1:],
                         ("issue", "edit", "20", "--repo", "fransogrt/transporte", "--parent", "10"))
        self.assertEqual(gh_mock.call_args_list[1].args[1:],
                         ("issue", "edit", "20", "--repo", "fransogrt/transporte", "--add-blocked-by", "11"))
        self.assertEqual(gh_mock.call_args_list[2].args[1:],
                         ("issue", "edit", "20", "--repo", "fransogrt/transporte", "--add-label", "enhancement"))
        project_mock.assert_called_once_with(self.repo, "url", "Todo")

    def test_issue_create_cli_failure_is_partial(self):
        data = flow.result("issue-create", self.repo, "PENDING", approvalId="approved",
                           existingIssue=None, parent=None, blockedBy=[], labels=[], projectTarget="Todo")
        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "gh", side_effect=common.Blocked("create falló")), \
             patch.object(flow, "project_state") as project_mock:
            with self.assertRaises(common.Blocked) as caught:
                flow.execute(data, self.repo, args(title="A", body="B"))
        self.assertTrue(caught.exception.partial)
        project_mock.assert_not_called()

    def test_existing_issue_keeps_in_progress_project_status(self):
        project = {"number": 1, "id": "project", "title": "Roadmap"}
        existing = {"number": 20, "url": "url", "state": "OPEN", "parent": None,
                    "blockedBy": [], "labels": [],
                    "projectItems": [{"title": "Roadmap", "status": {"name": "In Progress"}}]}
        with patch.object(flow, "project", return_value=project), \
             patch.object(flow, "project_option", return_value=({}, {})), \
             patch.object(flow, "gh_json", return_value=[
                 {"number": 20, "title": "A", "body": "B", "url": "url"}
             ]), patch.object(flow, "issue_relations", return_value=existing):
            data = flow.plan("issue-create", self.repo, args(title="A", body="B"))
        self.assertIsNone(data["projectTarget"])
        self.assertEqual(data["githubEffects"], ["Conserva el estado actual del Project"])

    def test_issue_relations_rejects_direct_cycle(self):
        details = {12: {"number": 12, "url": "url12", "parent": None, "blockedBy": {"nodes": [], "totalCount": 0}},
                   13: {"number": 13, "url": "url13", "state": "OPEN",
                        "blockedBy": {"nodes": [{"number": 12}], "totalCount": 1}}}
        with patch.object(flow, "issue_details", side_effect=lambda cwd, n: details[n]):
            with self.assertRaisesRegex(common.Blocked, "circular"):
                flow.issue_relations(self.repo, 12, None, [13])

    def test_issue_connections_reject_truncated_results(self):
        self.assertEqual(flow.issue_nodes({"nodes": [{"number": 3}], "totalCount": 1}),
                         [{"number": 3}])
        with self.assertRaisesRegex(common.Blocked, "incompletas"):
            flow.issue_nodes({"nodes": [{"number": 3}], "totalCount": 2})

    def test_issue_start_uses_linked_worktree(self):
        def create(cwd, *parts):
            self.git("worktree", "add", "-b", "feature/example", parts[-1])
        with self.issue_environment(), patch.object(flow, "gh", side_effect=create) as gh_mock, \
             patch.object(flow, "linked_branch", return_value=True):
            data = flow.plan("issue-start", self.repo, args(number="12"))
            result = flow.execute(data, self.repo, args(number="12"))
        self.assertEqual(result["status"], "PASS")
        self.assertEqual(data["approval"], "directa")
        self.assertEqual(data["issue"], 12)
        self.assertEqual(gh_mock.call_args_list[0].args[1:],
                          ("issue", "develop", "12", "--repo", "fransogrt/transporte",
                           "--base", "develop", "--name", "feature/example",
                           "--checkout", "--worktree", data["affectedFiles"][0]))

    def test_existing_unlinked_worktree_reused_from_any_checkout(self):
        target = Path(self.tmp.name) / "custom-location"
        self.git("worktree", "add", "-b", "feature/old", str(target))
        with self.issue_environment(), patch.object(flow, "gh") as mutation:
            for cwd in (self.repo, target):
                options = args(number="12", branch="feature/old")
                data = flow.plan("issue-start", cwd, options)
                self.assertEqual(data["affectedFiles"], [str(target)])
                self.assertEqual(data["startMode"], "reuse")
                outcome = flow.execute(data, cwd, options)
                self.assertTrue(outcome["warnings"])
                self.assertEqual(outcome["status"], "PASS")
            mutation.assert_not_called()

    def test_issue_develop_failure_is_partial_even_without_local_worktree(self):
        with self.issue_environment(), \
             patch.object(flow, "gh", side_effect=common.Blocked("checkout falló")), \
             patch.object(flow, "project_state") as project_mock:
            data = flow.plan("issue-start", self.repo, args(number="12"))
            with self.assertRaises(common.Blocked) as caught:
                flow.execute(data, self.repo, args(number="12"))
        self.assertTrue(caught.exception.partial)
        project_mock.assert_not_called()

    def test_local_branch_recovery_and_dirty_target(self):
        self.git("branch", "feature/original-title")
        with self.issue_environment(linked=["feature/original-title"]), patch.object(flow, "gh") as mutation:
            data = flow.plan("issue-start", self.repo, args(number="12"))
            self.assertEqual(data["startMode"], "local")
            outcome = flow.execute(data, self.repo, args(number="12"))
            self.assertEqual(outcome["status"], "PASS")
            again = flow.plan("issue-start", self.repo, args(number="12"))
            self.assertEqual(again["startMode"], "reuse")
            target = Path(again["affectedFiles"][0])
            (target / "uncommitted").write_text("user work")
            with self.assertRaisesRegex(common.Blocked, "sin guardar"):
                flow.plan("issue-start", self.repo, args(number="12"))
            mutation.assert_not_called()

    def test_issue_start_approval_tracks_reused_branch_sha(self):
        self.git("branch", "feature/existing")
        with self.issue_environment(linked=["feature/existing"]), patch.object(flow, "gh") as mutation:
            data = flow.plan("issue-start", self.repo, args(number="12"))
            self.git("switch", "feature/existing")
            self.git("commit", "--allow-empty", "-m", "advance")
            self.git("switch", "develop")
            with self.assertRaisesRegex(common.Blocked, "Precondiciones"):
                flow.execute(data, self.repo, args(number="12"))
            mutation.assert_not_called()

    def test_issue_start_remote_recovery_plan(self):
        remote = self.git("rev-parse", "HEAD") + "\trefs/heads/feature/existing"
        with self.issue_environment(remote, linked=["feature/existing"]):
            data = flow.plan("issue-start", self.repo, args(number="12"))
        self.assertEqual(data["startMode"], "remote")
        self.assertIsNone(data["localBranchSha"])
        self.assertTrue(data["remoteBranchSha"])

    def test_issue_start_recovers_remote_without_recreating_it(self):
        source = Path(self.tmp.name) / "remote"
        subprocess.run(["git", "clone", "--bare", str(self.repo), str(source)],
                       check=True, capture_output=True)
        head = self.git("rev-parse", "HEAD")
        subprocess.run(["git", "--git-dir", str(source), "update-ref",
                        "refs/heads/feature/existing", head], check=True)
        actual_git = flow.git
        remote = head + "\trefs/heads/feature/existing"
        def fake_git(cwd, *parts):
            if parts[:1] == ("ls-remote",):
                return remote
            if parts[:1] == ("fetch",):
                return actual_git(cwd, "fetch", str(source), parts[-1])
            return actual_git(cwd, *parts)
        with self.issue_environment(remote, linked=["feature/existing"]), \
             patch.object(flow, "git", side_effect=fake_git), \
             patch.object(flow, "gh") as mutation:
            data = flow.plan("issue-start", self.repo, args(number="12"))
            result = flow.execute(data, self.repo, args(number="12"))
            self.assertEqual(result["status"], "PASS")
            self.assertEqual(self.git("rev-parse", "feature/existing"), head)
            self.assertEqual(flow.plan("issue-start", self.repo, args(number="12"))["startMode"], "reuse")
            mutation.assert_not_called()

    def test_issue_start_replans_after_project_failure(self):
        self.git("branch", "feature/existing")
        with self.issue_environment(linked=["feature/existing"]):
            data = flow.plan("issue-start", self.repo, args(number="12"))
            with patch.object(flow, "project_state", side_effect=common.Blocked("project unavailable")):
                with self.assertRaises(common.Blocked) as caught:
                    flow.execute(data, self.repo, args(number="12"))
                self.assertTrue(caught.exception.partial)
            recovery = flow.plan("issue-start", self.repo, args(number="12"))
            self.assertEqual(recovery["startMode"], "reuse")
            self.assertEqual(flow.execute(recovery, self.repo, args(number="12"))["status"], "PASS")

    def test_issue_start_revalidates_link_before_mutation(self):
        self.git("branch", "feature/existing")
        remote = self.git("rev-parse", "HEAD") + "\trefs/heads/feature/existing"
        with self.issue_environment(remote, linked=["feature/existing"]), patch.object(flow, "gh") as mutation:
            data = flow.plan("issue-start", self.repo, args(number="12"))
            with patch.object(flow, "linked_branch", return_value=True):
                with self.assertRaisesRegex(common.Blocked, "Precondiciones"):
                    flow.execute(data, self.repo, args(number="12"))
            mutation.assert_not_called()

    def test_issue_start_ambiguous_and_occupied_paths(self):
        self.git("branch", "feature/one")
        self.git("branch", "feature/two")
        with self.issue_environment(linked=["feature/one", "feature/two"]):
            with self.assertRaisesRegex(common.Blocked, "Varias"):
                flow.plan("issue-start", self.repo, args(number="12"))
            target = Path(self.tmp.name) / "transporte-wt-feature-one"
            target.mkdir()
            with self.assertRaisesRegex(common.Blocked, "ocupada"):
                flow.plan("issue-start", self.repo, args(number="12", branch="feature/one"))

    def test_issue_finish_allows_unnumbered_branch(self):
        self.git("switch", "-c", "feature/old")
        with self.issue_environment(), patch.object(flow, "prs", return_value=[]):
            data = flow.plan("issue-finish", self.repo, args(number="12", pr_body="verified"))
        self.assertEqual(data["issue"], 12)
        self.assertEqual(data["approval"], "explícita")

    def test_issue_finish_requires_verified_link_on_existing_pr(self):
        self.git("switch", "-c", "feature/old")
        with self.issue_environment(), \
             patch.object(flow, "prs", return_value=[{"number": 44}]), \
             patch.object(flow, "gh_json", side_effect=[
                 {"state": "OPEN", "url": "https://github.com/fransogrt/transporte/issues/12"},
                 {"closingIssuesReferences": [], "labels": []}]):
            with self.assertRaisesRegex(common.Blocked, "sin vínculo"):
                flow.plan("issue-finish", self.repo, args(number="12"))

    def test_linked_branch_must_belong_to_same_repository(self):
        wrong = "feature/example https://github.com/fransogrt/other/tree/feature/example"
        correct = "feature/example https://github.com/fransogrt/transporte/tree/feature/example"
        with patch.object(flow, "gh", side_effect=[wrong, correct]):
            self.assertFalse(flow.linked_branch(self.repo, 12, "feature/example"))
            self.assertTrue(flow.linked_branch(self.repo, 12, "feature/example"))

    def test_linked_branches_lists_only_verified_names(self):
        table = ("feature/one\thttps://github.com/fransogrt/transporte/tree/feature/one\n"
                 "feature/two https://github.com/fransogrt/other/tree/feature/two\n"
                 "broken-row\t<stderr>")
        with patch.object(flow, "gh", return_value=table):
            self.assertEqual(flow.linked_branches(self.repo, 12), ["feature/one"])

    def test_duplicate_issue_number_invalid(self):
        for value in ("0", "-2", "abc", "12x"):
            with self.assertRaises(common.Blocked):
                common.issue_number(value)

    def test_pr_label_validation_and_parser(self):
        parsed = flow.make_parser().parse_args(["issue-finish", "12", "--label", "bug",
                                               "--label", "documentation"])
        self.assertEqual(parsed.label, ["bug", "documentation"])
        for values, catalog, message in (
            (["bug", "bug"], [], "repetidas"),
            (["unknown"], [{"name": "bug"}], "inexistente"),
            (["bug"], [{"name": "bug"}] * 1000, "incompleto"),
            (["bug"], {"name": "bug"}, "no verificables"),
        ):
            with patch.object(flow, "gh_json", return_value=catalog):
                with self.assertRaisesRegex(common.Blocked, message):
                    flow.requested_labels(self.repo, values)

    def test_pr_labels_plan_revalidates_current_labels_and_pr_identity(self):
        self.git("switch", "-c", "feature/example")
        labels = ["documentation", "bug"]
        pr = {"number": 44, "headRefOid": self.git("rev-parse", "HEAD")}
        def fake_json(cwd, *parts):
            if parts[:2] == ("label", "list"):
                return [{"name": "bug"}, {"name": "documentation"}]
            if parts[:2] == ("issue", "view"):
                return {"state": "OPEN", "url": "https://github.com/fransogrt/transporte/issues/12"}
            return {"labels": [{"name": name} for name in labels], "closingIssuesReferences": [
                {"url": "https://github.com/fransogrt/transporte/issues/12"}]}
        options = args(number="12", label=["bug"])
        with patch.object(flow, "gh_json", side_effect=fake_json), \
             patch.object(flow, "prs", side_effect=lambda *a: [pr.copy()]), \
             patch.object(flow, "remote_sha", return_value="sha"):
            data = flow.plan("issue-finish", self.repo, options)
            labels.reverse()
            self.assertEqual(data["approvalId"], flow.plan("issue-finish", self.repo, options)["approvalId"])
            labels.remove("bug")
            with self.assertRaisesRegex(common.Blocked, "Precondiciones"):
                flow.execute(data, self.repo, options)
            labels.append("bug")
            pr["number"] = 45
            with self.assertRaisesRegex(common.Blocked, "Precondiciones"):
                flow.execute(data, self.repo, options)

    def test_pr_labels_create_update_retry_and_verification(self):
        self.git("switch", "-c", "feature/example")
        original_git = flow.git
        def fake_git(cwd, *parts):
            return "" if parts[:1] == ("push",) else original_git(cwd, *parts)
        for existing, missing, final, fail in (
            (False, ["bug"], ["bug"], False),
            (True, ["bug"], ["documentation", "bug"], False),
            (True, [], ["documentation", "bug"], False),
            (True, ["bug"], ["documentation"], True),
            (True, ["bug"], ["bug"], True),
        ):
            with self.subTest(existing=existing, missing=missing, final=final):
                data = flow.result("issue-finish", self.repo, "PENDING", approvalId="approved",
                                   issue=12, remoteSha="sha", prHeadSha=None,
                                   prNumber=44 if existing else None,
                                   labels=["bug"], prLabels=["documentation"] if existing else [],
                                   missingLabels=missing)
                response = {"labels": [{"name": name} for name in final],
                            "closingIssuesReferences": [{"url": "https://github.com/fransogrt/transporte/issues/12"}]}
                with patch.object(flow, "plan", return_value=data), \
                     patch.object(flow, "remote_sha", return_value="sha"), \
                     patch.object(flow, "git", side_effect=fake_git), \
                     patch.object(flow, "prs", side_effect=[[{"number": 44}]] if existing
                                  else [[], [{"number": 44}]]), \
                     patch.object(flow, "gh_json", return_value=response), \
                     patch.object(flow, "merge_gate") as merge, \
                     patch.object(flow, "gh") as mutation:
                    options = args(number="12", pr_body="Verified", label=["bug"], merge=fail)
                    if fail:
                        with self.assertRaises(common.Blocked) as caught:
                            flow.execute(data, self.repo, options)
                        self.assertTrue(caught.exception.partial)
                        merge.assert_not_called()
                    else:
                        self.assertEqual(flow.execute(data, self.repo, options)["status"], "PASS")
                    if not existing:
                        command = mutation.call_args.args
                        self.assertIn("Fixes #12", command[command.index("--body") + 1])
                        self.assertEqual(command[-2:], ("--label", "bug"))
                    elif missing:
                        self.assertEqual(mutation.call_args.args[1:],
                                         ("pr", "edit", "44", "--repo", "fransogrt/transporte",
                                          "--add-label", "bug"))
                    else:
                        mutation.assert_not_called()

    def test_commit_plan_rejects_duplicate_file(self):
        self.git("switch", "-c", "feature/example")
        (self.repo / "README.md").write_text("changed\n")
        path = self.repo / "plan.json"
        path.write_text(json.dumps({"commits": [
            {"message": "feat: first", "files": ["README.md"]},
            {"message": "feat: second", "files": ["README.md"]}]}))
        with self.assertRaises(common.Blocked):
            flow.commit_plan(self.repo, str(path))

    def test_commit_plan_accepts_destination_of_renamed_file(self):
        self.git("switch", "-c", "feature/example")
        self.git("mv", "README.md", "BACK.md")
        path = self.repo / "plan.json"
        path.write_text(json.dumps({"commits": [
            {"message": "refactor: rename", "files": ["BACK.md"]}]}))
        self.assertEqual(flow.commit_plan(self.repo, str(path))[0]["files"], ["BACK.md"])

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

    def test_new_pr_links_issue_in_development(self):
        self.git("switch", "-c", "feature/12-example")
        data = flow.result("issue-finish", self.repo, "PENDING", approvalId="approved",
                           issue=12, remoteSha="sha", prHeadSha=None)
        original_git = flow.git

        def fake_git(cwd, *parts):
            return "" if parts[:1] == ("push",) else original_git(cwd, *parts)

        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "remote_sha", return_value="sha"), \
             patch.object(flow, "git", side_effect=fake_git), \
             patch.object(flow, "prs", side_effect=[[], [{"number": 44}]]), \
             patch.object(flow, "gh_json", return_value={"labels": [], "closingIssuesReferences": [
                 {"url": "https://github.com/fransogrt/transporte/issues/12"}]}), \
             patch.object(flow, "gh") as gh_mock:
            outcome = flow.execute(data, self.repo, args(number="12", pr_body="Verified tests"))
        self.assertEqual(outcome["status"], "PASS")
        self.assertIn("Fixes #12", gh_mock.call_args.args[-1])

    def test_duplicate_pr_blocks_issue_finish(self):
        self.git("switch", "-c", "feature/example")
        with self.issue_environment(), patch.object(flow, "prs", return_value=[{"number": 1}, {"number": 2}]):
            with self.assertRaisesRegex(common.Blocked, "PR duplicada"):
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
            if parts[:2] == ("pr", "view"):
                return {"closingIssuesReferences": [{"url": "https://github.com/fransogrt/transporte/issues/12"}]}
            return {"url": "https://github.com/fransogrt/transporte/issues/12", "state": "CLOSED"}

        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "remote_sha", return_value=develop_sha), \
             patch.object(flow, "git", side_effect=fake_git), \
             patch.object(flow, "gh_json", side_effect=fake_gh_json), \
             patch.object(flow, "project_state"):
            outcome = flow.execute(data, self.repo, args(number="012", branch="feature/12-example"))
        self.assertEqual(outcome["status"], "PASS")
        self.assertFalse(flow.exists_ref(self.repo, "refs/heads/feature/12-example"))
        self.assertTrue(flow.exists_ref(self.repo, f"refs/heads/backup/feature-12-example-{feature_sha[:12]}"))

    def test_cleanup_blocks_main_checkout_before_any_mutation(self):
        self.git("switch", "-c", "feature/old")
        target = Path(self.tmp.name) / "development"
        self.git("worktree", "add", str(target), "develop")
        with patch.object(flow, "project") as project_mock, patch.object(flow, "gh") as mutation:
            with self.assertRaisesRegex(common.Blocked, "checkout principal"):
                flow.plan("cleanup", target, args(number="12", branch="feature/old"))
            mutation.assert_not_called()
            project_mock.assert_not_called()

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
                 {"closingIssuesReferences": [{"url": "https://github.com/fransogrt/transporte/issues/12"}]},
                 {"url": "https://github.com/fransogrt/transporte/issues/12", "state": "CLOSED"}]), \
             patch.object(flow, "project_state") as project_mock:
            with self.assertRaises(common.Blocked):
                flow.execute(data, self.repo, args(number="12", branch="feature/12-example"))
            project_mock.assert_not_called()
        self.assertTrue(linked.joinpath("private.txt").exists())
        self.assertTrue(flow.exists_ref(self.repo, "refs/heads/feature/12-example"))


if __name__ == "__main__":
    unittest.main()
