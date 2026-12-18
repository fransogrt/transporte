"""Evidencia de verificación local: registros, reutilización, informe, capturas y publicación. Sin GitHub real."""
import json
import os
import subprocess
import sys
import shutil
import tempfile
import time
import unittest
from shutil import rmtree
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))
import common  # noqa: E402
import counts  # noqa: E402
import evidence  # noqa: E402
import git_flow as flow  # noqa: E402
import report  # noqa: E402
import validation  # noqa: E402

ISSUE_URL = "https://github.com/fransogrt/transporte/issues/12"
ARTIFACT = "informe-verificacion"
SKILL = ".agents/skills/do-git-actions"
# Salida real de `ng test`: colores y, en el registro de CI, fecha al inicio de cada línea.
VITEST = ("2026-12-17T20:13:51.9615643Z \x1b[2m Test Files \x1b[22m \x1b[1m\x1b[32m11 passed\x1b[39m\x1b[22m\x1b[90m (11)\x1b[39m\n"
          "\x1b[2m      Tests \x1b[22m \x1b[1m\x1b[32m67 passed\x1b[39m\x1b[22m\x1b[90m (67)\x1b[39m\n"
          "2026-12-17T20:13:51.9619182Z \x1b[2m   Duration \x1b[22m \x1b[1m\x1b[33m 3.84s\n")
MAVEN = ("[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.294 s -- in es.x.TerritorialContractTest\n"
         "[WARNING] Tests run: 21, Failures: 0, Errors: 0, Skipped: 21, Time elapsed: 0.002 s -- in es.x.CatalogIntegrationTest\n"
         "[INFO] Running es.x.CatalogIntegrationTest\n[INFO] Tests run: 3, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.1 s -- in es.x.CatalogArchitectureTest\n"
         "[INFO] Tests run: 26, Failures: 0, Errors: 0, Skipped: 21\n")
INTEGRATION = ("2026-12-17T19:02:11.0000000Z CatalogIntegrationTest: {'tests': 21, 'skipped': 0, 'failures': 0, 'errors': 0}\n"
               "2026-12-17T19:02:11.0000000Z CatalogCommitIntegrationTest: {'tests': 3, 'skipped': 0, 'failures': 0, 'errors': 0}\n")


def args(**values):
    defaults = dict(number=None, title=None, body=None, kind="feature", slug=None,
                    commit_plan=None, phase="release", branch=None, recovery_sha=None,
                    pr_body=None, release_body=None, label=None, parent=None,
                    blocked_by=None, merge=False, captura_antes=None, captura_despues=None,
                    sin_capturas=None)
    defaults.update(values)
    return SimpleNamespace(**defaults)


def passing(name, argv, cwd, timeout=300):
    return {"name": name, "status": "PASS", "command": argv, "exitCode": 0, "durationSeconds": 1.5}


class RepoCase(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.repo = Path(self.tmp.name) / "transporte"
        self.repo.mkdir()
        self.git("init", "-b", "develop")
        self.git("config", "user.name", "Test")
        self.git("config", "user.email", "test@example.org")
        self.commit("README.md", "initial\n", "initial")
        self.git("remote", "add", "origin", "https://github.com/fransogrt/transporte.git")
        self.base = self.head
        self.git("update-ref", "refs/remotes/origin/develop", self.base)
        self.branch()
        # Ninguna prueba publica nada real: sin un `gh` fijo delante, el de la máquina (con la
        # extensión instalada) podría recibir una publicación de verdad.
        deny = Path(self.tmp.name) / "gh-deny"
        deny.mkdir()
        (deny / "gh").write_text("#!/usr/bin/env python3\nimport sys\nsys.stderr.write('gh no disponible en las pruebas\\n')\n"
                                 "sys.exit(1)\n")
        (deny / "gh").chmod(0o755)
        guard = patch.dict(os.environ, PATH=f"{deny}{os.pathsep}{os.environ['PATH']}")
        guard.start()
        self.addCleanup(guard.stop)

    def git(self, *parts):
        return subprocess.run(["git", *parts], cwd=self.repo, text=True, capture_output=True, check=True).stdout.strip()

    @property
    def head(self):
        return self.git("rev-parse", "HEAD")

    def write(self, path, text):
        file = self.repo / path
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text(text, encoding="utf-8")
        return file

    def commit(self, path, text, message):
        self.write(path, text)
        self.git("add", path)
        self.git("commit", "-m", message)
        return self.head

    def branch(self, name="feature/ejemplo"):
        self.git("switch", "-c", name)

    def plan_file(self, *commits):
        path = Path(self.tmp.name) / "plan.json"
        path.write_text(json.dumps({"commits": [{"message": message, "files": files} for message, files in commits]}))
        return str(path)

    def image(self, name, size=16):
        path = Path(self.tmp.name) / "capturas"
        path.mkdir(exist_ok=True)
        (path / name).write_bytes(b"\x89PNG" + bytes(size))
        return str(path / name)

    def finish(self, results, publish=None, error=None, **options):
        """Ejecuta issue-finish con GitHub simulado; devuelve resultado, llamadas a la API y a gh."""
        head = self.head
        data = flow.result("issue-finish", self.repo, "PENDING", approvalId="approved",
                           issue=12, remoteSha="sha", prHeadSha=None)
        original_git = flow.git

        def fake_git(cwd, *parts):
            return "" if parts[:1] == ("push",) else original_git(cwd, *parts)

        api_calls = []

        def fake_api(cwd, *parts):
            api_calls.append(parts)
            if isinstance(publish, Exception):
                raise publish
            commit = next(part.split("=", 1)[1] for part in parts if part.startswith("commit_oid="))
            return 201, {"name": ARTIFACT, "number": 7, "commit_oid": commit}

        with patch.object(flow, "plan", return_value=data), \
             patch.object(flow, "remote_sha", return_value="sha"), \
             patch.object(flow, "git", side_effect=fake_git), \
             patch.object(flow, "prs", side_effect=[[], [{"number": 44, "headRefOid": head}]]), \
             patch.object(flow, "gh_json", return_value={"labels": [], "closingIssuesReferences": [{"url": ISSUE_URL}]}), \
             patch.object(flow, "gh") as mutation, \
             patch.object(evidence, "http", side_effect=fake_api), \
             patch.object(evidence, "checks", return_value=results, side_effect=error) as run_checks:
            outcome = flow.execute(data, self.repo, args(number="12", pr_body="Verified", **options))
        return outcome, api_calls, mutation, run_checks


class CommitRecordTests(RepoCase):
    def test_commit_keeps_results_for_the_checked_sha_outside_versioned_files(self):
        self.write(f"{SKILL}/notas.md", "cambio\n")
        options = args(commit_plan=self.plan_file(("docs: anota la skill", [f"{SKILL}/notas.md"])))
        with patch.object(validation, "run_check", side_effect=passing):
            outcome = flow.execute(flow.plan("commit", self.repo, options), self.repo, options)
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(outcome["evidence"]["sha"], self.head)
        record = evidence.load_record(self.repo, self.head)
        self.assertEqual(record["origin"], "commit")
        self.assertEqual(record["paths"], [f"{SKILL}/notas.md"])
        self.assertEqual({item["name"]: item["status"] for item in record["results"]},
                         {"wiki-frontmatter": "NOT_APPLICABLE", "maven-verify": "NOT_APPLICABLE",
                          "frontend": "NOT_APPLICABLE", "docker-compose-config": "NOT_APPLICABLE",
                          "skill-tests": "PASS"})
        self.assertEqual(record["results"][-1]["durationSeconds"], 1.5)
        path = evidence.record_path(self.repo, self.head)
        self.assertTrue(path.is_file())
        self.assertTrue(path.is_relative_to(self.repo / ".git"))
        self.assertEqual(self.git("status", "--porcelain"), "")
        self.assertNotIn(str(Path.home()), outcome["evidence"]["path"])
        self.assertEqual(report.display(Path("/home/alguien/proyectos/x.md")), "~/proyectos/x.md")
        self.assertEqual(report.display(Path("/Users/otro/x")), "~/x")

    def test_commit_does_not_attribute_results_while_foreign_changes_remain(self):
        self.write(f"{SKILL}/notas.md", "cambio\n")
        self.write("ajeno.txt", "trabajo de otra persona\n")
        options = args(commit_plan=self.plan_file(("docs: anota la skill", [f"{SKILL}/notas.md"])))
        with patch.object(validation, "run_check", side_effect=passing):
            outcome = flow.execute(flow.plan("commit", self.repo, options), self.repo, options)
        self.assertEqual(outcome["status"], "PASS")
        self.assertNotIn("evidence", outcome)
        self.assertIsNone(evidence.load_record(self.repo, self.head))
        self.assertTrue(any("no se atribuyen al SHA" in warning for warning in outcome["warnings"]))
        self.assertEqual(self.git("log", "-1", "--format=%s"), "docs: anota la skill")

    def test_multi_commit_plan_is_attributed_only_to_the_final_sha(self):
        self.write(f"{SKILL}/notas.md", "cambio\n")
        self.write("AGENTS.md", "# instrucciones\n")
        first = ("docs: anota la skill", [f"{SKILL}/notas.md"])
        second = ("docs: explica el flujo", ["AGENTS.md"])
        options = args(commit_plan=self.plan_file(first, second))
        with patch.object(validation, "run_check", side_effect=passing) as run_check:
            outcome = flow.execute(flow.plan("commit", self.repo, options), self.repo, options)
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(run_check.call_count, 1, "las comprobaciones se ejecutan una sola vez")
        final = self.head
        first_sha = self.git("rev-parse", "HEAD~1")
        record = evidence.load_record(self.repo, final)
        self.assertEqual(record["sha"], final)
        self.assertEqual(record["paths"], sorted(["AGENTS.md", f"{SKILL}/notas.md"]))
        self.assertIsNone(evidence.load_record(self.repo, first_sha))

    def test_old_records_expire_when_a_new_one_is_saved(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        evidence.clean_record(self.repo, "commit", ["README.md"], [{"name": "skill-tests", "status": "PASS"}])
        old = evidence.record_path(self.repo, "1" * 40)
        old.write_text("{}")
        stale = time.time() - (evidence.RECORD_DAYS + 1) * 86400
        os.utime(old, (stale, stale))
        fresh = evidence.record_path(self.repo, "2" * 40)
        fresh.write_text("{}")
        self.commit("AGENTS.md", "# agentes\n", "docs: agentes")
        evidence.clean_record(self.repo, "commit", ["AGENTS.md"], [{"name": "skill-tests", "status": "PASS"}])
        self.assertFalse(old.exists())
        self.assertTrue(fresh.exists())
        self.assertTrue(evidence.load_record(self.repo, self.head))

    def test_unwritable_evidence_folder_is_a_warning(self):
        self.write(f"{SKILL}/notas.md", "cambio\n")
        # Un archivo donde va la carpeta de evidencia impide crear los registros.
        (self.repo / ".git" / "transporte").write_text("no es una carpeta\n")
        options = args(commit_plan=self.plan_file(("docs: anota la skill", [f"{SKILL}/notas.md"])))
        with patch.object(validation, "run_check", side_effect=passing):
            outcome = flow.execute(flow.plan("commit", self.repo, options), self.repo, options)
        self.assertEqual(outcome["status"], "PASS")
        self.assertNotIn("evidence", outcome)
        self.assertTrue(any("No se pudieron conservar los resultados" in warning for warning in outcome["warnings"]))
        self.commit("README.md", "cambio\n", "docs: readme")
        # El respaldo va a una carpeta controlada: la prueba no escribe ni borra nada en el /tmp real.
        sandbox = Path(self.tmp.name) / "temporal"
        sandbox.mkdir()
        victim = sandbox / "de-otra-herramienta"
        victim.mkdir()
        stale = time.time() - (evidence.RECORD_DAYS + 1) * 86400
        os.utime(victim, (stale, stale))
        original = tempfile.mkdtemp
        with patch.object(evidence.tempfile, "mkdtemp", side_effect=lambda **options: original(dir=sandbox, **options)):
            outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}])
        self.assertEqual(outcome["status"], "PASS", "el informe se publica aunque no se conserve el registro")
        self.assertEqual(len(api), 1)
        # La caducidad solo mira la carpeta `informes` del almacén: nada fuera de ella se toca.
        self.assertTrue(victim.exists(), "una carpeta antigua junto al respaldo no es del almacén")
        self.assertTrue(any("carpeta temporal" in warning for warning in outcome["warnings"]))

    def test_corrupt_or_foreign_record_is_ignored(self):
        path = evidence.record_path(self.repo, self.head)
        path.parent.mkdir(parents=True)
        for content in ({}, "no json", {"version": 1, "sha": "otro", "results": []}, {"version": 2, "sha": self.head}):
            path.write_text(content if isinstance(content, str) else json.dumps(content))
            self.assertIsNone(evidence.load_record(self.repo, self.head))


class ReuseTests(RepoCase):
    def record(self, results, origin="commit"):
        self.assertTrue(evidence.clean_record(self.repo, origin, [item["name"] for item in results], results))
        return self.head

    def test_valid_record_is_reused_and_only_missing_groups_run(self):
        paths = [f"{SKILL}/a.md", "AGENTS.md"]
        self.write(paths[0], "a\n")
        self.write(paths[1], "# agentes\n")
        self.git("add", ".")
        self.git("commit", "-m", "docs: primer commit")
        recorded = self.record([{"name": "wiki-frontmatter", "status": "NOT_APPLICABLE"},
                                {"name": "skill-tests", "status": "PASS", "command": ["python3"], "durationSeconds": 2}])
        self.commit("web/src/app.ts", "console.log('x')\n", "feat: toca la web")
        scope = evidence.pr_scope(self.repo)
        self.assertEqual(scope["paths"], sorted(paths + ["web/src/app.ts"]))
        plan = evidence.verification_plan(self.repo)
        self.assertEqual(plan["reuse"], [{"group": "skill-tests", "sha": recorded, "recordedAt": plan["reuse"][0]["recordedAt"]}])
        self.assertEqual(plan["run"], ["frontend"])
        self.assertEqual(plan["scopeFiles"], 3)
        self.assertFalse(evidence.verification_plan(self.repo, remote=self.base)["staleBase"])
        with patch.object(evidence, "checks", return_value=[
                {"name": "frontend", "status": "PENDING", "reason": "npm o dependencias locales ausentes"}]) as run:
            results = evidence.verify(self.repo, scope)
        run.assert_called_once_with(self.repo, scope["paths"],
                                    only={"wiki-frontmatter", "maven-verify", "frontend", "docker-compose-config"})
        self.assertEqual([(item["name"], item["status"], item.get("reusedFrom")) for item in results], [
            ("frontend", "PENDING", None), ("skill-tests", "PASS", recorded)])
        saved = evidence.load_record(self.repo, self.head)
        self.assertEqual(saved["origin"], "issue-finish")
        self.assertEqual([item["name"] for item in saved["results"]], ["frontend", "skill-tests"])
        self.assertNotIn("reusedFrom", saved["results"][1])
        self.assertEqual(evidence.verification_plan(self.repo)["run"], ["frontend"])

    def test_record_is_invalidated_when_its_paths_change_later(self):
        self.commit(f"{SKILL}/a.md", "a\n", "docs: primer commit")
        self.record([{"name": "skill-tests", "status": "PASS"}])
        self.commit(f"{SKILL}/a.md", "b\n", "docs: cambia la skill")
        plan = evidence.verification_plan(self.repo)
        self.assertEqual(plan["reuse"], [])
        self.assertIn("skill-tests", plan["run"])

    def test_record_survives_later_commits_that_do_not_touch_its_paths(self):
        self.commit(f"{SKILL}/a.md", "a\n", "docs: primer commit")
        recorded = self.record([{"name": "skill-tests", "status": "PASS"}])
        self.commit("AGENTS.md", "# agentes\n", "docs: instrucciones")
        plan = evidence.verification_plan(self.repo)
        self.assertEqual([entry["sha"] for entry in plan["reuse"]], [recorded])
        self.assertEqual(plan["run"], [])

    def test_update_from_develop_invalidates_records_of_the_changed_area(self):
        self.commit("back/pom.xml", "<project/>\n", "build: pom")
        self.record([{"name": "maven-verify", "status": "PASS", "exitCode": 0}])
        self.git("switch", "-c", "tmp-develop", "origin/develop")
        develop = self.commit("back/src/Nuevo.java", "class Nuevo {}\n", "feat: nuevo en develop")
        self.git("switch", "feature/ejemplo")
        self.git("update-ref", "refs/remotes/origin/develop", develop)
        self.git("merge", "--no-edit", "origin/develop")
        plan = evidence.verification_plan(self.repo, remote=develop)
        self.assertEqual(plan["base"], develop)
        self.assertEqual(plan["scopeFiles"], 1, "el alcance es el de la PR, no lo que trajo develop")
        self.assertEqual(plan["reuse"], [])
        self.assertIn("maven-verify", plan["run"])
        self.assertFalse(plan["staleBase"])

    def test_scope_and_selection_cover_the_whole_pull_request(self):
        self.commit("web/src/app.ts", "console.log('x')\n", "feat: web")
        self.commit("README.md", "cambio\n", "docs: readme")
        plan = evidence.verification_plan(self.repo)
        self.assertEqual(plan["scopeFiles"], 2)
        self.assertEqual(plan["run"], ["frontend"])
        self.assertFalse(evidence.verification_plan(self.repo, remote="otro")["staleBase"] is False)

    def test_pending_failed_or_not_applicable_results_are_not_reused(self):
        for index, results in enumerate(([{"name": "skill-tests", "status": "PENDING"}],
                                         [{"name": "skill-tests", "status": "BLOCKED"}],
                                         [{"name": "skill-tests", "status": "FAIL"}],
                                         [{"name": "skill-tests", "status": "NOT_APPLICABLE"}],
                                         [{"name": "frontend", "status": "PENDING", "reason": "x"},
                                          {"name": "npm:test", "status": "PASS"}])):
            with self.subTest(results=results):
                self.commit(f"{SKILL}/a.md", f"versión {index}\n", "docs: cambia")
                self.record(results)
                self.assertEqual(evidence.verification_plan(self.repo)["reuse"], [])

    def test_not_configured_results_are_reused_as_they_describe_the_tree(self):
        self.commit(f"{SKILL}/a.md", "a\n", "docs: primer commit")
        self.record([{"name": "maven-verify", "status": "NOT_CONFIGURED"}])
        self.commit("back/pom.xml", "<project/>\n", "build: pom")
        plan = evidence.verification_plan(self.repo)
        self.assertEqual(plan["reuse"], [])
        self.assertIn("maven-verify", plan["run"])

    def test_missing_develop_ref_is_reported_without_blocking(self):
        self.git("update-ref", "-d", "refs/remotes/origin/develop")
        plan = evidence.verification_plan(self.repo)
        self.assertIn("error", plan)
        self.assertNotIn("run", plan)


class PublicationTests(RepoCase):
    def failing(self):
        return [{"name": "wiki-frontmatter", "status": "NOT_APPLICABLE"},
                {"name": "skill-tests", "status": "FAIL", "exitCode": 1, "durationSeconds": 3,
                 "command": ["python3", "-m", "unittest"], "excerpt": ["AssertionError: no coincide"]},
                {"name": "npm:lint", "status": "NOT_CONFIGURED"},
                {"name": "frontend", "status": "PENDING", "reason": "npm o dependencias locales ausentes"}]

    def artifact(self, validations):
        return [item for item in validations if item["name"] == "artefacto-informe"]

    def test_failed_check_is_published_and_does_not_block_the_pr(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        head = self.head
        outcome, api, mutation, run_checks = self.finish(self.failing())
        self.assertEqual(outcome["status"], "PASS")
        self.assertIn("PR creada", outcome["actions"])
        self.assertTrue(any("no bloquean la PR: skill-tests" in warning for warning in outcome["warnings"]))
        self.assertTrue(any("sin ejecutar" in warning for warning in outcome["warnings"]))
        self.assertEqual(self.artifact(outcome["validations"])[0]["status"], "PASS")
        self.assertEqual(api, [("--method", "PUT", f"repos/fransogrt/transporte/pulls/44/artifacts/{ARTIFACT}",
                                "-f", "type=generic", "-f", f"commit_oid={head}",
                                "-F", f"body=@{evidence.report_path(self.repo, 'feature/ejemplo')}")])
        self.assertEqual(mutation.call_count, 1, "la creación de la PR sigue siendo la única llamada a gh")
        run_checks.assert_called_once_with(self.repo, ["README.md"], only=set(validation.GROUPS))
        text = evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8")
        self.assertIn(f"@ `{head[:12]}`", text)
        self.assertIn("| `skill-tests` | FAIL |", text)
        self.assertIn("```text\nAssertionError: no coincide\n```", text)
        self.assertIn("`npm:lint` — NOT_CONFIGURED", text)
        self.assertIn("`frontend` — PENDING", text)
        self.assertIn("1 archivos frente a `develop`", text)
        self.assertIn("Sin capturas: el cambio no aportó evidencia visual.", text)
        self.assertIn(f"**Resultado global:** con comprobaciones fallidas.", text)
        self.assertIn("https://github.com/fransogrt/transporte/pull/44/checks", text)
        self.assertIn("actions?query=branch%3Afeature%2Fejemplo", text)
        self.assertNotIn(str(Path.home()), text)

    def test_artifact_is_omitted_without_executed_checks_or_captures(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        outcome, api, _, _ = self.finish([{"name": "wiki-frontmatter", "status": "NOT_APPLICABLE"},
                                          {"name": "maven-verify", "status": "NOT_APPLICABLE"}])
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(api, [])
        self.assertEqual(self.artifact(outcome["validations"])[0]["status"], "NOT_APPLICABLE")
        self.assertFalse(evidence.report_path(self.repo, "feature/ejemplo").exists())

    def test_reused_results_name_their_origin(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        recorded = self.head
        with patch.object(evidence, "checks", return_value=[{"name": "skill-tests", "status": "PASS", "durationSeconds": 2}]):
            evidence.clean_record(self.repo, "commit", ["README.md"], [{"name": "skill-tests", "status": "PASS", "durationSeconds": 2}])
        self.commit("AGENTS.md", "# agentes\n", "docs: agentes")
        results = evidence.verify(self.repo, evidence.pr_scope(self.repo))
        reused = [item for item in results if item.get("reusedFrom")]
        self.assertEqual([(item["name"], item["reusedFrom"], item["reusedOrigin"]) for item in reused],
                         [("skill-tests", recorded, "commit")])
        text = report.markdown(evidence.local_report(self.repo, 44, 12, evidence.pr_scope(self.repo), results, {}, False, None, []))
        self.assertIn(f"| `skill-tests` | PASS | — | 2 s | reutilizada de `{recorded[:12]}` (commit, {reused[0]['reusedAt'].removesuffix('Z').replace('T', ' ')} UTC) |", text)

    def test_publication_failure_is_a_warning(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        outcome, _, mutation, _ = self.finish(self.failing(), publish=common.Blocked("no se publicó (HTTP 403: falta permiso)"))
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(self.artifact(outcome["validations"])[0]["status"], "FAIL")
        self.assertTrue(any("Artefacto informe-verificacion no se publicó (HTTP 403: falta permiso)" in warning
                            for warning in outcome["warnings"]))
        self.assertTrue(any(action.startswith("informe informe-verificacion generado en ") for action in outcome["actions"]),
                        "la ruta del informe local se comunica aunque falle la publicación")
        self.assertEqual(mutation.call_count, 1)
        self.assertTrue(evidence.report_path(self.repo, "feature/ejemplo").exists(), "el informe local se conserva")

    def test_rejected_publication_explains_the_cause(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        path = evidence.report_path(self.repo, "feature/ejemplo")
        path.parent.mkdir(parents=True)
        path.write_text("# Informe\n")
        body = {"message": "Resource not accessible by integration", "documentation_url": "https://x"}
        with patch.object(evidence, "http", return_value=(403, body)) as http:
            with self.assertRaisesRegex(common.Blocked, r"no se publicó \(HTTP 403: falta permiso de escritura sobre la PR\). "
                                                        r"Resource not accessible by integration"):
                evidence.publish(self.repo, 44, ARTIFACT, "a" * 40, path)
        http.assert_called_once_with(self.repo, "--method", "PUT", f"repos/fransogrt/transporte/pulls/44/artifacts/{ARTIFACT}",
                                     "-f", "type=generic", "-f", "commit_oid=" + "a" * 40, "-F", f"body=@{path}")
        for status, hint in ((404, "vista previa"), (422, "rechazó el contenido"), (429, "limitó"), (500, "error de GitHub")):
            with self.subTest(status=status), patch.object(evidence, "http", return_value=(status, None)):
                with self.assertRaises(common.Blocked) as caught:
                    evidence.publish(self.repo, 44, ARTIFACT, "a" * 40, path)
                self.assertIn(f"(HTTP {status}", str(caught.exception))
                self.assertIn(hint, str(caught.exception))
        with patch.object(evidence, "http", return_value=(201, {"name": "otro", "commit_oid": "b" * 40})):
            with self.assertRaisesRegex(common.Blocked, "no se confirmó en GitHub asociado al SHA"):
                evidence.publish(self.repo, 44, ARTIFACT, "a" * 40, path)

    def test_http_adapter_reads_status_and_body_without_stderr(self):
        bin_dir = Path(self.tmp.name) / "bin"
        bin_dir.mkdir()
        fake = bin_dir / "gh"
        fake.write_text("#!/usr/bin/env python3\nimport sys\n"
                        "sys.stdout.write('HTTP/2.0 403 Forbidden\\r\\nContent-Type: application/json\\r\\n\\r\\n"
                        "{\"message\": \"no\"}\\n')\nsys.stderr.write('token secreto')\nsys.exit(1)\n")
        fake.chmod(0o755)
        with patch.dict(os.environ, PATH=f"{bin_dir}{os.pathsep}{os.environ['PATH']}"):
            self.assertEqual(common.http(self.repo, "x"), (403, {"message": "no"}))
            fake.write_text("#!/usr/bin/env python3\nimport sys\nsys.stdout.write('sin cabeceras')\n")
            with self.assertRaisesRegex(common.Blocked, "estado HTTP verificable"):
                common.http(self.repo, "x")
        with patch.object(common, "run", return_value=(1, "HTTP/1.1 100 Continue\n\nHTTP/2.0 201 Created\n\n[]")):
            self.assertEqual(common.http(self.repo, "x"), (201, []))

    def test_unexpected_error_in_evidence_does_not_block_the_pr(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        outcome, api, _, _ = self.finish([], error=RuntimeError("boom"))
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(api, [])
        self.assertTrue(any("error inesperado (RuntimeError)" in warning for warning in outcome["warnings"]))

    def test_pr_with_another_sha_gets_no_artifact(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        original = evidence.sha

        def other(cwd):
            return self.git("rev-parse", "HEAD~1") if original(cwd) == self.head else original(cwd)

        with patch.object(evidence, "sha", side_effect=other):
            outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}])
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(api, [])
        self.assertEqual(self.artifact(outcome["validations"])[0]["status"], "BLOCKED")

    def test_each_publication_uses_the_published_sha(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        first = self.head
        outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}])
        self.assertEqual(outcome["status"], "PASS")
        self.commit("AGENTS.md", "# agentes\n", "docs: agentes")
        second = self.head
        outcome, more, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}])
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual([call[call.index(f"commit_oid={first}") - 1] for call in api], ["-f"])
        self.assertEqual([part for call in api + more for part in call if part.startswith("commit_oid=")],
                         [f"commit_oid={first}", f"commit_oid={second}"])
        self.assertEqual(evidence.load_record(self.repo, second)["origin"], "issue-finish")

    def test_plan_lists_artifact_among_effects_and_keeps_explicit_approval(self):
        self.commit(f"{SKILL}/a.md", "a\n", "docs: primer commit")
        with patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), \
             patch.object(flow, "remote_sha", return_value=self.base):
            data = flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado"))
        self.assertEqual(data["approval"], "explícita")
        self.assertEqual(data["verification"]["run"], ["skill-tests"])
        self.assertIn(f"Publica o actualiza el artefacto de PR {ARTIFACT} asociado al SHA {self.head[:12]} "
                      "si hay comprobaciones ejecutadas o capturas", data["githubEffects"])
        self.assertEqual(data["artifact"], {"name": ARTIFACT, "captures": {"antes": 0, "despues": 0}, "attachments": False, "mode": "REST"})
        self.assertIn(f"gh api --method PUT repos/fransogrt/transporte/pulls/<PR>/artifacts/{ARTIFACT}", data["commands"])
        self.assertIn("ejecuta antes de publicar el artefacto: skill-tests", data["commands"])
        self.assertEqual(data["warnings"], [])
        approval = data["approvalId"]
        evidence.clean_record(self.repo, "commit", [f"{SKILL}/a.md"], [{"name": "skill-tests", "status": "PASS"}])
        with patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), \
             patch.object(flow, "remote_sha", return_value=self.base):
            reused = flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado"))
        self.assertEqual(reused["verification"]["run"], [])
        self.assertNotEqual(reused["approvalId"], approval, "la aprobación cubre también qué se ejecutará al publicar")

    def test_plan_reports_stale_develop_and_unreadable_scope(self):
        with patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), \
             patch.object(flow, "remote_sha", return_value="f" * 40):
            data = flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado"))
        self.assertTrue(any("repite `update`" in warning for warning in data["warnings"]))
        self.git("update-ref", "-d", "refs/remotes/origin/develop")
        with patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), \
             patch.object(flow, "remote_sha", return_value=self.base):
            data = flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado"))
        self.assertEqual(data["status"], "PENDING")
        self.assertIn("error", data["verification"])
        self.assertTrue(any("ejecuta update" in warning for warning in data["warnings"]))

    def test_invalid_capture_blocks_the_plan_before_any_effect(self):
        with patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), \
             patch.object(flow, "remote_sha", return_value=self.base), patch.object(flow, "gh") as mutation:
            with self.assertRaisesRegex(common.Blocked, "Captura"):
                flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado",
                                                           captura_despues=[str(Path(self.tmp.name) / "ausente.png")]))
        mutation.assert_not_called()

    def test_captures_without_extension_are_listed_and_reported(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        antes, despues = self.image("antes.png"), self.image("despues.png")
        with self.fake_gh(installed=False)[0]:
            outcome, api, _, _ = self.finish([], captura_antes=[antes], captura_despues=[despues],
                                             sin_capturas=None)
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(self.artifact(outcome["validations"])[0]["status"], "PASS", "las capturas son evidencia aunque no haya comprobaciones")
        self.assertEqual(len(api), 1)
        self.assertTrue(any("no está instalada la extensión gh-pr-artifact" in warning for warning in outcome["warnings"]))
        folder = evidence.report_path(self.repo, "feature/ejemplo").parent / "capturas"
        self.assertEqual(sorted(path.name for path in folder.iterdir()), ["antes-1.png", "despues-1.png"])
        text = evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8")
        self.assertIn("### Pantalla 1\n\n- Antes 1: `antes-1.png`\n- Después 1: `despues-1.png`", text)
        self.assertNotIn("![", text)
        self.assertIn("no adjuntas", text)

    def test_no_test_reaches_a_real_gh(self):
        # La guarda no depende de la máquina: el `gh` del PATH es el denegador de esta prueba.
        deny = Path(self.tmp.name) / "gh-deny"
        done = subprocess.run(["gh", "pr-artifact", "--help"], capture_output=True, text=True)
        self.assertEqual((done.returncode, done.stderr.strip()), (1, "gh no disponible en las pruebas"))
        self.assertEqual(shutil.which("gh"), str(deny / "gh"))
        self.assertFalse(evidence.extension_installed(self.repo), "sin doble, la extensión cuenta por ausente")

    def fake_gh(self, installed=True, output=None, code=0, stderr=""):
        """Un `gh` falso delante en el PATH que responde a `pr-artifact` como lo haría gh con la
        extensión instalada. No hay ningún binario `gh-pr-artifact` en el PATH."""
        bin_dir = Path(self.tmp.name) / "bin"
        bin_dir.mkdir(exist_ok=True)
        log = Path(self.tmp.name) / "gh.log"
        settings = {"FAKE_INSTALLED": "1" if installed else "0", "FAKE_ARGS": str(log),
                    "FAKE_OUT": output if output is not None else "created\t9\tinforme-verificacion\t-\t\n",
                    "FAKE_CODE": str(code), "FAKE_ERR": stderr}
        (bin_dir / "gh").write_text(
            "#!/usr/bin/env python3\nimport json, os, sys\n"
            "args = sys.argv[1:]\n"
            "if args[:1] != ['pr-artifact'] or os.environ['FAKE_INSTALLED'] != '1':\n"
            "    sys.stderr.write('unknown command pr-artifact for gh')\n"
            "    sys.exit(1)\n"
            "with open(os.environ['FAKE_ARGS'], 'a') as handle:\n"
            "    handle.write(json.dumps(args) + '\\n')\n"
            "if args[1:2] == ['--help']:\n"
            "    sys.stdout.write('usage: gh pr-artifact publish ...\\n')\n"
            "    sys.exit(0)\n"
            "sys.stdout.write(os.environ['FAKE_OUT'])\n"
            "sys.stderr.write(os.environ['FAKE_ERR'])\n"
            "sys.exit(int(os.environ['FAKE_CODE']))\n")
        (bin_dir / "gh").chmod(0o755)
        self.assertFalse((bin_dir / "gh-pr-artifact").exists())
        return patch.dict(os.environ, PATH=f"{bin_dir}{os.pathsep}{os.environ['PATH']}", **settings), log

    def test_extension_is_detected_through_gh_without_a_binary_in_the_path(self):
        with self.fake_gh()[0]:
            self.assertTrue(evidence.extension_installed(self.repo))
            with patch.object(evidence, "run", wraps=evidence.run) as run:
                evidence.extension_installed(self.repo)
            run.assert_called_once_with(["gh", "pr-artifact", "--help"], self.repo)
            self.assertIsNone(evidence.shutil.which("gh-pr-artifact"), "no hay binario suelto en el PATH")
        with self.fake_gh(installed=False)[0]:
            self.assertFalse(evidence.extension_installed(self.repo))
        with patch.object(evidence, "run", side_effect=common.Blocked("No se pudo ejecutar gh (FileNotFoundError)")):
            self.assertFalse(evidence.extension_installed(self.repo))

    def test_plan_sees_the_extension_installed_through_gh(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        antes = self.image("antes.png")
        with self.fake_gh()[0], \
             patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), patch.object(flow, "remote_sha", return_value=self.base):
            data = flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado", captura_antes=[antes]))
            self.assertEqual(data["artifact"], {"name": ARTIFACT, "captures": {"antes": 1, "despues": 0},
                                                "attachments": True, "mode": "extensión"})
            self.assertFalse(any("gh-pr-artifact" in warning for warning in data["warnings"]))
        with self.fake_gh(installed=False)[0], \
             patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), patch.object(flow, "remote_sha", return_value=self.base):
            data = flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado", captura_antes=[antes]))
            self.assertEqual(data["artifact"]["attachments"], False)
            self.assertTrue(any("no está instalada la extensión gh-pr-artifact" in warning for warning in data["warnings"]))

    def test_extension_publishes_with_attachments_and_markdown_shows_images(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        head = self.head
        antes, despues = self.image("antes.png"), self.image("despues.png")
        environment, log = self.fake_gh()
        with environment:
            outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}],
                                             captura_antes=[antes], captura_despues=[despues])
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(api, [], "con adjuntos se publica por la extensión")
        folder = evidence.report_path(self.repo, "feature/ejemplo").parent / "capturas"
        calls = [json.loads(line) for line in log.read_text(encoding="utf-8").splitlines()]
        # La invocación documentada de la extensión oficial: `gh pr-artifact publish …`, una opción
        # `--attach` por fichero y el OID completo con `--commit`.
        self.assertEqual(calls, [
            ["pr-artifact", "--help"],
            ["pr-artifact", "publish", "44", "--repo", "fransogrt/transporte", "--name", ARTIFACT,
             "--body-file", str(evidence.report_path(self.repo, "feature/ejemplo")),
             "--commit", head, "--attach", str(folder / "antes-1.png"), "--attach", str(folder / "despues-1.png")]])
        self.assertTrue(any("artefacto informe-verificacion publicado (extensión, nº 9)" in action
                            for action in outcome["actions"]))
        published = self.artifact(outcome["validations"])[0]
        self.assertEqual((published["status"], published["attachments"]), ("PASS", 2))
        text = evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8")
        self.assertIn("### Pantalla 1\n\n**Antes**\n\n![Antes 1](./capturas/antes-1.png)\n\n**Después**\n\n"
                      "![Después 1](./capturas/despues-1.png)", text)
        self.assertFalse(any("gh-pr-artifact" in warning for warning in outcome["warnings"]))

    def test_unpaired_capture_is_listed_without_empty_sections(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        antes = self.image("antes.png")
        with self.fake_gh(installed=False)[0]:
            outcome, _, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}], captura_antes=[antes])
        self.assertEqual(outcome["status"], "PASS")
        text = evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8")
        self.assertIn("- Antes 1: `antes-1.png`", text)
        self.assertNotIn("Después", text)
        self.assertNotIn("### Pantalla", text)

    def test_more_than_fifty_captures_are_rejected_in_the_plan(self):
        images = [self.image(f"antes-{index}.png") for index in range(51)]
        with patch.object(flow, "gh_json", return_value={"state": "OPEN", "url": ISSUE_URL}), \
             patch.object(flow, "prs", return_value=[]), \
             patch.object(flow, "remote_sha", return_value=self.base), patch.object(flow, "gh") as mutation:
            with self.assertRaisesRegex(common.Blocked, "Como máximo 50 capturas"):
                flow.plan("issue-finish", self.repo, args(number="12", pr_body="verificado", captura_antes=images))
        mutation.assert_not_called()

    def test_extension_output_is_read_as_documented(self):
        # Con salida por tubería la extensión emite cinco campos: estado, número, nombre, origen y motivo.
        self.commit("README.md", "cambio\n", "docs: readme")
        antes = self.image("antes.png")
        cases = (
            ("updated\t7\tinforme-verificacion\t-\t\n", 0, "PASS", "publicado (extensión, nº 7)"),
            ("restored\t7\tinforme-verificacion\t-\t\n", 0, "PASS", "publicado (extensión, nº 7)"),
            ("skipped\t7\tinforme-verificacion\t-\t\n", 0, "FAIL", "no se publicó: la extensión terminó con código 0"),
            ("created\t9\tinforme-verificacion\t-\tupload failed: 403\n", 1,
             "FAIL", "se guardó (nº 9) pero algún adjunto falló: upload failed: 403"),
            ("created\t9\tinforme-verificacion\t-\tupload failed: 403\n", 0,
             "FAIL", "se guardó (nº 9) pero algún adjunto falló: upload failed: 403"),
            ("failed\t\tinforme-verificacion\t-\tsin permiso\n", 1, "FAIL", "no se publicó: la extensión terminó con código 1 (sin permiso)"),
            ("", 1, "FAIL", "no se publicó: la extensión terminó con código 1"),
        )
        for output, code, status, expected in cases:
            with self.subTest(output=output, code=code):
                environment, _ = self.fake_gh(output=output, code=code, stderr="error: uso incorrecto\n")
                with environment:
                    outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}], captura_antes=[antes])
                self.assertEqual(outcome["status"], "PASS", "un fallo del informe no bloquea la PR")
                self.assertEqual(api, [], "no se reintenta por REST sin avisar")
                self.assertEqual(self.artifact(outcome["validations"])[0]["status"], status)
                self.assertIn(expected, " ".join(outcome["actions"] + outcome["warnings"]))
                self.assertNotIn("error: uso incorrecto", " ".join(outcome["actions"] + outcome["warnings"]),
                                 "stderr de la extensión no se difunde")

    def test_missing_capture_reason_is_written(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        outcome, _, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}],
                                       sin_capturas="el navegador de Orca no estaba disponible")
        self.assertEqual(outcome["status"], "PASS")
        text = evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8")
        self.assertIn("Sin capturas: el navegador de Orca no estaba disponible.", text)

    def test_local_report_is_redacted_before_it_is_written(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        # `publish` vuelve a ocultar el fichero antes de enviarlo: aquí falla nada más entrar,
        # para que lo que hay en disco sea solo lo que escribió la generación del informe.
        with patch.object(evidence, "publish", side_effect=common.Blocked("no se publicó (HTTP 403)")):
            outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}],
                                             sin_capturas="sin capturas: DB_PASSWORD=no-deberia-salir")
        self.assertEqual(outcome["status"], "PASS")
        self.assertNotIn("no-deberia-salir", evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8"))
        self.assertIn("DB_PASSWORD=[oculto]", evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8"))

    def test_undeterminable_scope_is_reported_as_blocked_with_its_cause(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        self.git("update-ref", "-d", "refs/remotes/origin/develop")
        outcome, api, _, _ = self.finish([])
        self.assertEqual(outcome["status"], "PASS")
        self.assertEqual(api, [])
        entry = self.artifact(outcome["validations"])[0]
        self.assertEqual(entry["status"], "BLOCKED")
        self.assertIn("no se ejecutaron comprobaciones", entry["reason"])

    def test_local_report_and_its_temporary_backup_hide_numeric_credentials(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        reason = "sin capturas: pass=123456 y pwd=654321"
        outcome, _, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}], sin_capturas=reason)
        self.assertEqual(outcome["status"], "PASS")
        text = evidence.report_path(self.repo, "feature/ejemplo").read_text(encoding="utf-8")
        self.assertNotIn("123456", text)
        self.assertNotIn("654321", text)
        self.assertIn("pass=[oculto] y pwd=[oculto]", text)
        # Respaldo temporal: el informe se oculta antes de escribirse también fuera del almacén.
        link = evidence.report_path(self.repo, "feature/ejemplo").parent
        rmtree(link)
        link.symlink_to(Path(self.tmp.name) / "ajena", target_is_directory=True)
        sandbox = Path(self.tmp.name) / "temporal"
        sandbox.mkdir()
        original = tempfile.mkdtemp
        with patch.object(evidence.tempfile, "mkdtemp", side_effect=lambda **options: original(dir=sandbox, **options)):
            outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}], sin_capturas=reason)
        self.assertEqual(len(api), 1)
        backup = next(sandbox.rglob(f"{ARTIFACT}.md")).read_text(encoding="utf-8")
        self.assertNotIn("123456", backup)
        self.assertNotIn("654321", backup)
        self.assertIn("pass=[oculto] y pwd=[oculto]", backup)

    def test_old_reports_of_other_branches_expire(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        reports = evidence.store(self.repo) / "informes"
        stale = time.time() - (evidence.RECORD_DAYS + 1) * 86400
        old = reports / "feature-antigua"
        old.mkdir(parents=True)
        (old / "capturas").mkdir()
        os.utime(old / "capturas", (stale, stale))
        os.utime(old, (stale, stale))
        fresh = reports / "feature-reciente"
        fresh.mkdir()
        # Carpeta antigua por sus capturas, pero con un informe reciente: sigue en uso.
        active = reports / "feature-activa"
        active.mkdir()
        (active / f"{ARTIFACT}.md").write_text("# Informe\n")
        (active / "capturas").mkdir()
        os.utime(active / "capturas", (stale, stale))
        os.utime(active, (stale, stale))
        # Otra carpeta del almacén, fuera de `informes`: no es un informe y no caduca aquí.
        outside = evidence.store(self.repo) / "otra-carpeta-antigua"
        outside.mkdir()
        os.utime(outside, (stale, stale))
        # Enlaces dentro de `informes`, uno colgante: no se siguen ni interrumpen la caducidad.
        (reports / "enlace-colgante").symlink_to(reports / "no-existe")
        foreign = Path(self.tmp.name) / "ajena"
        foreign.mkdir()
        os.utime(foreign, (stale, stale))
        (reports / "enlace-ajeno").symlink_to(foreign, target_is_directory=True)
        outcome, _, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}])
        self.assertEqual(outcome["status"], "PASS")
        self.assertFalse(old.exists())
        self.assertTrue((active / f"{ARTIFACT}.md").exists(), "manda la fecha del informe, no la de la carpeta")
        self.assertTrue(fresh.exists())
        self.assertTrue(outside.exists(), "la caducidad no sale de la carpeta de informes")
        self.assertTrue((reports / "enlace-colgante").is_symlink())
        self.assertTrue((reports / "enlace-ajeno").is_symlink())
        self.assertTrue(foreign.exists(), "no se borra el destino de un enlace")

    def test_reports_and_captures_never_go_through_a_planted_symlink(self):
        self.commit("README.md", "cambio\n", "docs: readme")
        link = evidence.store(self.repo) / "informes" / "feature-ejemplo"
        link.parent.mkdir(parents=True)
        foreign = Path(self.tmp.name) / "ajena"
        (foreign / "capturas").mkdir(parents=True)
        (foreign / "capturas" / "antes-1.png").write_bytes(b"original")
        (foreign / f"{ARTIFACT}.md").write_text("original\n")
        link.symlink_to(foreign, target_is_directory=True)
        # El respaldo va a una carpeta controlada: nada se escribe en el /tmp real.
        sandbox = Path(self.tmp.name) / "temporal"
        sandbox.mkdir()
        original = tempfile.mkdtemp
        backup = patch.object(evidence.tempfile, "mkdtemp",
                              side_effect=lambda **options: original(dir=sandbox, **options))
        # Con capturas: no se copian a través del enlace y no se publica sin ellas.
        outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}],
                                         captura_antes=[self.image("antes.png")])
        self.assertEqual(outcome["status"], "PASS")
        self.assertTrue(any("enlace a otra carpeta" in warning for warning in outcome["warnings"]))
        self.assertEqual(api, [], "no se publica sin las capturas solicitadas")
        # Sin capturas: el informe no se escribe a través del enlace; va a una carpeta temporal.
        with backup:
            outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}])
        self.assertEqual(len(api), 1)
        self.assertTrue(any("carpeta temporal" in warning for warning in outcome["warnings"]))
        self.assertEqual(len(list(sandbox.iterdir())), 1)
        # Si solo el archivo del informe es un enlace, tampoco se escribe a través de él.
        link.unlink()
        link.mkdir()
        (link / f"{ARTIFACT}.md").symlink_to(foreign / f"{ARTIFACT}.md")
        with backup:
            outcome, api, _, _ = self.finish([{"name": "skill-tests", "status": "PASS"}])
        self.assertEqual(len(api), 1)
        self.assertTrue(any("carpeta temporal" in warning for warning in outcome["warnings"]))
        # La carpeta ajena no cambia en ningún caso.
        self.assertEqual(sorted(str(path.relative_to(foreign)) for path in foreign.rglob("*")),
                         ["capturas", "capturas/antes-1.png", "informe-verificacion.md"])
        self.assertEqual((foreign / "capturas" / "antes-1.png").read_bytes(), b"original")
        self.assertEqual((foreign / f"{ARTIFACT}.md").read_text(encoding="utf-8"), "original\n")


class ReportTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.folder = Path(self.tmp.name)

    def test_verdict_never_claims_success_without_execution(self):
        self.assertEqual(report.verdict([]), "sin comprobaciones ejecutadas")
        self.assertEqual(report.verdict([{"status": "NOT_APPLICABLE"}, {"status": "NOT_CONFIGURED"}]), "sin comprobaciones ejecutadas")
        self.assertEqual(report.verdict([{"status": "PENDING"}, {"status": "NOT_APPLICABLE"}]), "incompleta, hay comprobaciones sin ejecutar")
        self.assertEqual(report.verdict([{"status": "PASS"}, {"status": "NOT_CONFIGURED"}]), "todas las comprobaciones ejecutadas superadas")
        self.assertEqual(report.verdict([{"status": "PASS"}, {"status": "FAIL"}]), "con comprobaciones fallidas")
        self.assertFalse(report.has_evidence([{"status": "PENDING"}], {}))
        self.assertTrue(report.has_evidence([], {"despues": ["d.png"]}))
        self.assertTrue(report.has_evidence([{"status": "FAIL"}], {}))

    def test_markdown_sections_counts_omissions_and_provenance(self):
        results = [{"name": "maven-verify", "status": "PASS", "command": ["mvn", "verify"], "exitCode": 0,
                    "durationSeconds": 95.4, "reusedFrom": "a" * 40, "reusedOrigin": "commit", "reusedAt": "2026-12-17T20:30:00Z",
                    "counts": {"tests": 85, "failures": 0, "errors": 0, "skipped": 24,
                               "omitted": [{"class": "CatalogIntegrationTest", "skipped": 21}]}},
                   {"name": "npm:test", "status": "PASS", "command": ["npm", "run", "test"], "durationSeconds": 12,
                    "counts": {"tests": 67, "passed": 67, "failed": 0, "skipped": 0, "files": 11}},
                   {"name": "npm:lint", "status": "NOT_CONFIGURED"},
                   {"name": "frontend", "status": "NOT_APPLICABLE"}]
        text = report.markdown({"origin": "agente", "generatedAt": "2026-12-17T21:00:00Z", "repository": "fransogrt/transporte",
                                "branch": "feature/x", "sha": "b" * 40, "base": {"ref": "develop", "sha": "c" * 40},
                                "issue": 84, "pullRequest": 44, "scopeText": "3 archivos", "results": results,
                                "captures": {}, "attachments": False, "capturesMissing": "sin cambios visuales",
                                "notes": ["Nota de procedencia."],
                                "links": {"registro": "https://github.com/fransogrt/transporte/actions/runs/1"}})
        self.assertIn("| 2 | 0 | 0 | 0 | 1 | 1 |", text)
        self.assertIn("**Resultado global:** todas las comprobaciones ejecutadas superadas.", text)
        self.assertIn("| `maven-verify` | PASS | `mvn verify` | 1 m 35 s | reutilizada de `aaaaaaaaaaaa` (commit, 2026-12-17 20:30:00 UTC) |", text)
        self.assertIn("| `npm:test` | PASS | `npm run test` | 12 s | ejecutada ahora |", text)
        self.assertIn("- `maven-verify`: 85 pruebas, 0 fallos, 0 errores, 24 omitidas.", text)
        self.assertIn("- Omitidas en `CatalogIntegrationTest`: 21.", text)
        self.assertIn("- `npm:test`: 67 pruebas, 67 superadas, 0 fallidas, 0 omitidas, 11 archivos de prueba.", text)
        self.assertIn("- `npm:lint` — NOT_CONFIGURED: el proyecto no la configura.", text)
        self.assertIn("- `frontend` — NOT_APPLICABLE: la selección por rutas no la activa.", text)
        self.assertIn("Sin capturas: sin cambios visuales.", text)
        self.assertIn("- Nota de procedencia.", text)
        self.assertIn("[registro](https://github.com/fransogrt/transporte/actions/runs/1)", text)
        self.assertNotIn("### Fallos", text)

    def test_counts_that_cannot_be_found_are_not_invented(self):
        text = report.markdown({"results": [{"name": "npm:test", "status": "PASS", "durationSeconds": 1}]})
        self.assertNotIn("Recuentos", text)
        self.assertNotIn("no disponibles", text)
        self.assertIn("| `npm:test` | PASS | — | 1 s | ejecutada ahora |", text)

    def test_redaction_hides_credentials_and_personal_paths(self):
        env = {"TERRITORIAL_DB_TEST_PASSWORD": "catalogo-ci", "HOME_ALT_TOKEN": "zzzz", "PATH": "/usr/bin"}
        # El marcador se compone: escrito de seguido dispararía el escáner de claves del `commit`.
        key = "-----BEGIN RSA " + "PRIVATE KEY-----\nMIIabc\n-----END RSA " + "PRIVATE KEY-----\n"
        text = ("password=hunter2 pwd='${DB_PASSWORD}' token: $GITHUB_TOKEN Authorization: Bearer abc\n"
                "ghp_abcdefghijklmnopqrstuvwxyz github_pat_XXXXXXXXXXXXXXXXXXXXXX AKIAABCDEFGHIJKLMNOP "
                + key +
                "/home/alguien/proyectos x catalogo-ci")
        clean = report.redact(text, env)
        for secret in ("hunter2", "ghp_abcdefghijklmnop", "github_pat_", "AKIA", "MIIabc", "/home/alguien", "catalogo-ci", "Bearer abc"):
            self.assertNotIn(secret, clean)
        self.assertIn("password=[oculto]", clean)
        self.assertIn("pwd='${DB_PASSWORD}'", clean)
        self.assertIn("token: $GITHUB_TOKEN", clean)
        self.assertIn("Authorization: [oculto]", clean)
        self.assertIn("~/proyectos", clean)
        self.assertEqual(report.redact(clean, env), clean, "la ocultación es idempotente")
        # Clave entre comillas, con prefijo o como opción: también son credenciales.
        for secret, hidden in (("hunter2", '{"password": "hunter2"}'), ("hunter2", "'password': 'hunter2'"),
                               ("valor", "DB_PASSWORD=valor"), ("clave", "-Dpassword=clave"),
                               ("secreto", "TERRITORIAL_DB_TEST_PASSWORD=secreto"), ("token-val", "--token=token-val"),
                               ("dXNlcjpwYXNz", "Authorization: Basic dXNlcjpwYXNzMTIzNDU2"),
                               ("Bearer abc", '{"Authorization": "Bearer abc.def.ghi"}'),
                               ("clave-secreta", "pass=clave-secreta"), ("valor-secreto", "--password valor-secreto"),
                               ("valor-secreto", "--token valor-secreto"), ("valor-secreto", "-db-password valor-secreto"),
                               ("clave-secreta", "jdbc:mariadb://usuario:clave-secreta@127.0.0.1:3307/db"),
                               ("clave-secreta", "https://usuario:clave-secreta@host/ruta"),
                               ("clave-secreta", "redis://:clave-secreta@host:6379"),
                               # Claves con prefijo pegado, incluidas las de castellano.
                               ("valor-secreto", "authToken=valor-secreto"), ("valor-secreto", "dbPassword: valor-secreto"),
                               ("valor-secreto", "clientSecret=valor-secreto"), ("valor-secreto", "accessToken=valor-secreto"),
                               ("valor-secreto", "PGPASSWORD=valor-secreto"), ("frase-secreta", "PASSPHRASE=frase-secreta"),
                               ("valor-secreto", "contraseña=valor-secreto"), ("valor-secreto", "--authToken valor-secreto"),
                               # Órdenes con la credencial pegada a una opción.
                               ("clave-secreta", "curl -u usuario:clave-secreta https://host/ruta"),
                               ("clave-secreta", "curl -sS -u usuario:clave-secreta -o salida https://host"),
                               ("clave-secreta", "curl -uusuario:clave-secreta https://host"),
                               ("clave-secreta", "curl --user usuario:clave-secreta https://host"),
                               ("Clave2024", "mysql -u root -pClave2024 transporte"),
                               ("Clave2024", "mysqldump -u root -pClave2024 transporte > copia.sql"),
                               ("clave-secreta", "sshpass -p clave-secreta ssh usuario@host"),
                               ("clave-secreta", "sshpass -pclave-secreta ssh usuario@host"),
                               ("abc12345", "nextToken=abc12345"),
                               # Un campo de credencial se oculta sea corto o numérico: también puede ser una contraseña.
                               ("85", "pass=85"), ("67", "Pass: 67"), ("123456", "pass=123456"), ("123456", "pwd=123456"),
                               ("1", "pwd=1"), ("123456", "--pass 123456"), ("123456", "PWD=123456"),
                               ("85", "--pass 85"), ("123", "--password 123"), ("12", "--token 12"), ("1", "-db-password 1"),
                               # Un valor entre comillas muy largo.
                               ("A1b2" * 75, '"password": "' + "A1b2" * 75 + '"')):
            with self.subTest(text=hidden):
                self.assertNotIn(secret, report.redact(hidden, env))
                self.assertFalse(report.leaked(hidden, env))
        for harmless in ("password_hash=abc", "tokenizer=abc", "Tests run: 85, Failures: 0",
                         "Basic authentication is required", "client_secret=${VAULT}", 'api_key: "${KEY}"',
                         "https://host:8080/ruta", "mailto:usuario@example.com",
                         "- password debe tener 8 caracteres", "mysql -u root -p -h host transporte",
                         "ssh -p 22 host", "curl https://host/ruta",
                         # Los recuentos van en campos que no nombran una credencial y se conservan.
                         "Test Files  11 passed (11)", "Tests  67 passed (67)",
                         "Tests run: 85, Failures: 0, Errors: 0, Skipped: 0",
                         "67 pruebas, 67 superadas, 0 fallidas, 0 omitidas, 11 archivos de prueba",
                         "jdbc://usuario:${DB_PASSWORD}@host/db",
                         # `-P` es el puerto de MySQL y el aviso de sshpass; un prefijo pegado en minúscula no es una clave.
                         "mysql -h host -P3306 transporte", "mysqldump -P3306 -u root transporte",
                         "sshpass -P \"assword\" ssh usuario@host", "bypass=enabled", "compass=norte",
                         "core.askpass=echo"):
            with self.subTest(text=harmless):
                self.assertEqual(report.redact(harmless, env), harmless)
        # En JSON, la ocultación de `Authorization` no se lleva por delante las claves siguientes.
        self.assertEqual(report.redact('{"Authorization": "Bearer abc", "otros": 1}', env),
                         '{"Authorization": [oculto], "otros": 1}')
        self.assertFalse(report.leaked("password=[oculto] token=${TOKEN} password=${DB_PASSWORD}", env))
        self.assertFalse(report.leaked("mvn verify terminó con código 1", env))
        for secret in ("ghp_abcdefghijklmnopqrstuvwxyz", "AKIAABCDEFGHIJKLMNOP", "password=otrosecreto", "SECRET=valor-real"):
            self.assertNotEqual(report.redact(secret, env), secret, secret)

    def test_report_is_redacted_before_reaching_github(self):
        path = self.folder / "informe.md"
        path.write_text("# Informe\n\nMotivo libre: password=uno-dos-tres y token: abcdefghijklmnop en ~/tmp\n")
        with patch.object(evidence, "http", return_value=(201, {"name": ARTIFACT, "commit_oid": "a" * 40})) as http:
            evidence.publish(Path.cwd(), 44, ARTIFACT, "a" * 40, path)
        http.assert_called_once()
        self.assertEqual(path.read_text(encoding="utf-8"),
                         "# Informe\n\nMotivo libre: password=[oculto] y token: [oculto] en ~/tmp\n")
        with patch.object(report, "leaked", return_value=True), \
             patch.object(evidence, "http") as http, patch.object(evidence, "run") as run:
            for attachments in ([], ["x.png"]):
                with self.assertRaisesRegex(common.Blocked, "credenciales que no se pudieron ocultar"):
                    evidence.publish(Path.cwd(), 44, ARTIFACT, "a" * 40, path, attachments)
        http.assert_not_called()
        run.assert_not_called()

    def test_counts_come_only_from_real_reports_and_summaries(self):
        folder = self.folder / "surefire"
        folder.mkdir()
        (folder / "TEST-a.xml").write_text('<testsuite name="es.x.CatalogIntegrationTest" tests="21" errors="0" skipped="21" failures="0"/>')
        (folder / "TEST-b.xml").write_text('<testsuite name="es.x.ModelsTest" tests="4" errors="1" skipped="0" failures="2"/>')
        (folder / "TEST-old.xml").write_text('<testsuite name="es.x.Old" tests="9" errors="0" skipped="0" failures="0"/>')
        total = counts.surefire_counts(folder)
        self.assertEqual((total["tests"], total["failures"], total["errors"], total["skipped"]), (34, 2, 1, 21))
        self.assertEqual(total["omitted"], [{"class": "CatalogIntegrationTest", "skipped": 21}])
        os.utime(folder / "TEST-old.xml", (1, 1))
        self.assertEqual(counts.surefire_counts(folder, since=time.time() - 3600)["tests"], 25)
        self.assertIsNone(counts.surefire_counts(folder / "ausente"))
        self.assertIsNone(counts.maven_log_counts("nada"))
        self.assertEqual(counts.maven_log_counts(MAVEN)["tests"], 26)
        self.assertEqual(counts.maven_log_counts(MAVEN)["skipped"], 21)
        self.assertIsNone(counts.vitest_counts("Tests: 3"))
        self.assertEqual(counts.vitest_counts(VITEST), {"tests": 67, "passed": 67, "failed": 0, "skipped": 0, "files": 11})
        self.assertEqual(counts.vitest_counts(" Test Files  2 failed | 9 passed (11)\n      Tests  3 failed | 1 skipped | 63 passed (67)\n"),
                         {"tests": 67, "passed": 63, "failed": 3, "skipped": 1, "files": 11})
        self.assertEqual(counts.integration_results(INTEGRATION), [
            {"class": "CatalogIntegrationTest", "tests": 21, "skipped": 0, "failures": 0, "errors": 0},
            {"class": "CatalogCommitIntegrationTest", "tests": 3, "skipped": 0, "failures": 0, "errors": 0}])

    def test_run_check_records_duration_excerpt_and_failure(self):
        good = validation.run_check("x", [sys.executable, "-c", "print('ok')"], Path.cwd())
        self.assertEqual((good["status"], good["exitCode"]), ("PASS", 0))
        self.assertIsInstance(good["durationSeconds"], float)
        self.assertNotIn("excerpt", good)
        bad = validation.run_check("npm:test", [sys.executable, "-c",
                                                "import sys; sys.stdout.write('\\x1b[31mERROR\\x1b[39m fallo esperado\\npassword=uno-dos-tres\\n'); sys.exit(3)"],
                                   Path.cwd())
        self.assertEqual((bad["status"], bad["exitCode"]), ("FAIL", 3))
        self.assertIn("ERROR fallo esperado", bad["excerpt"][0])
        self.assertIn("password=[oculto]", bad["excerpt"][1])
        missing = validation.run_check("x", ["/no/existe/programa"], Path.cwd())
        self.assertEqual((missing["status"], missing["reason"]), ("FAIL", "No se pudo ejecutar o agotó el tiempo"))

    def test_checks_only_runs_requested_groups_and_keeps_selection(self):
        root = self.folder / "repo"
        root.mkdir()
        everything = validation.checks(root, ["README.md"], only=set(validation.GROUPS))
        self.assertEqual([item["status"] for item in everything], ["NOT_APPLICABLE"] * 4)
        self.assertEqual(validation.checks(root, ["README.md"], only={"frontend"}),
                         [{"name": "frontend", "status": "NOT_APPLICABLE"}])
        self.assertEqual(validation.checks(root, [f"{SKILL}/x.py"], only={"skill-tests"})[0]["status"], "FAIL")
        self.assertEqual(validation.group_of("npm:build"), "frontend")
        self.assertEqual(validation.group_of("maven-verify"), "maven-verify")
        self.assertEqual(validation.selected(["web/a.ts", "compose.yml", "infra/x", f"{SKILL}/a", "back/b", "agents_wiki/c.md"]),
                         {group: True for group in validation.GROUPS})
        self.assertFalse(any(validation.selected(["frontend/a.ts", "webhook/b", "backends/c"]).values()))


if __name__ == "__main__":
    unittest.main()
