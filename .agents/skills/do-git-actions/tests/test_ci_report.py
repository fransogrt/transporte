"""Informe de verificación de CI: resultados reales de la ejecución y publicación no bloqueante. Sin GitHub real."""
import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))
import ci_report  # noqa: E402
import common  # noqa: E402
import counts  # noqa: E402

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


class FakeGitHub:
    def __init__(self, jobs, logs, pull=None, error=None):
        self.jobs_data, self.logs_data, self.pull, self.error, self.published = jobs, logs, pull, error, []
        self.log_calls = []

    def jobs(self, run_id):
        return self.jobs_data

    def logs(self, job_id):
        self.log_calls.append(job_id)
        return self.logs_data.get(job_id, "")

    def pull_request(self, number):
        return self.pull

    def publish(self, number, name, commit, path):
        if self.error:
            raise self.error
        self.published.append((number, name, commit, path.read_text(encoding="utf-8")))
        return {"name": name, "number": 5, "mode": "REST", "attachments": 0}


def ci_jobs():
    def job(id, name, conclusion, steps):
        return {"id": id, "name": name, "conclusion": conclusion, "html_url":
                f"https://github.com/fransogrt/transporte/actions/runs/501/jobs/{id}",
                "started_at": "2026-12-17T19:00:00Z", "completed_at": "2026-12-17T19:04:12Z",
                "steps": [{"name": title, "conclusion": outcome, "started_at": "2026-12-17T19:00:00Z",
                           "completed_at": "2026-12-17T19:01:30Z"} for title, outcome in steps]}
    return [job(1, "ci-backend", "success", [("Set up job", "success"), ("Check out the repository", "success"),
                                             ("Build and test the backend", "success"),
                                             ("Check that the integration tests ran", "success"),
                                             ("Show MariaDB logs", "skipped"),
                                             ("Post Check out the repository", "success")]),
            job(2, "ci-frontend", "failure", [("Set up job", "success"), ("Run unit tests", "failure"),
                                               ("Build", "skipped"), ("Complete job", "success")]),
            # El job que genera el informe todavía se está ejecutando.
            job(3, "ci-informe", None, [("Write and publish the verification report", None)])]


class CIReportTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.folder = Path(self.tmp.name)
        self.head, self.base, self.merge = "d" * 40, "6" * 40, "e" * 40
        self.pull = {"state": "open", "head": {"sha": self.head}, "base": {"sha": self.base}}
        self.payload = self.folder / "event.json"
        self.payload.write_text(json.dumps({"pull_request": {
            "number": 44, "head": {"sha": self.head, "ref": "feature/x"}, "base": {"sha": self.base, "ref": "develop"}}}))
        self.env = {"GITHUB_EVENT_NAME": "pull_request", "GITHUB_EVENT_PATH": str(self.payload),
                    "GITHUB_REPOSITORY": "fransogrt/transporte", "GITHUB_RUN_ID": "50147329319",
                    "GITHUB_SHA": self.merge, "GITHUB_SERVER_URL": "https://github.com",
                    "GITHUB_OUTPUT": str(self.folder / "output.txt"), "CI_REPORT_JOB": "ci-informe"}
        self.api = FakeGitHub(ci_jobs(), {1: MAVEN + INTEGRATION, 2: VITEST}, self.pull)

    def run_main(self, **env):
        output = self.folder / "informe.md"
        environment = dict(self.env, **env)
        with patch.dict(os.environ, environment, clear=False), patch.object(ci_report, "GitHub", return_value=self.api), \
             patch("sys.stdout") as out:
            code = ci_report.main(["--output", str(output)])
        return code, output, [call.args[0] for call in out.write.call_args_list]

    def test_report_describes_both_jobs_integration_failures_and_links(self):
        evidence = ci_report.build(self.env, self.api)
        self.assertEqual(evidence["sha"], self.head)
        self.assertIn(f"merge sintético `{self.merge}` de la cabecera `{self.head}` sobre `develop` en `{self.base}`",
                      evidence["testedState"])
        by_name = {item["name"]: item for item in evidence["results"]}
        self.assertEqual(by_name["ci-backend"]["status"], "PASS")
        self.assertEqual(by_name["ci-backend"]["counts"]["tests"], 26)
        self.assertEqual(by_name["ci-backend › Check that the integration tests ran"]["status"], "PASS")
        self.assertEqual(by_name["ci-frontend"]["status"], "FAIL")
        self.assertEqual(by_name["ci-frontend › Run unit tests"]["status"], "FAIL")
        self.assertEqual(by_name["ci-frontend › Run unit tests"]["counts"]["tests"], 67)
        self.assertEqual(by_name["ci-frontend › Build"]["status"], "NOT_APPLICABLE")
        self.assertEqual(by_name["ci-frontend › Build"]["reason"], "paso omitido por su condición de ejecución")
        self.assertEqual(by_name["ci-backend"]["durationSeconds"], 252)
        self.assertEqual(self.api.log_calls, [1, 2], "solo se leen registros de jobs terminados con resultado")
        for internal in ("ci-informe", "ci-backend › Set up job", "ci-backend › Post Check out the repository",
                         "ci-frontend › Set up job", "ci-frontend › Complete job"):
            self.assertNotIn(internal, by_name)
        self.assertEqual(evidence["integration"], [
            {"step": "Check that the integration tests ran", "status": "PASS"},
            {"class": "CatalogIntegrationTest", "tests": 21, "skipped": 0, "failures": 0, "errors": 0},
            {"class": "CatalogCommitIntegrationTest", "tests": 3, "skipped": 0, "failures": 0, "errors": 0}])
        code, output, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual("".join(written), "")
        self.assertEqual(self.api.published, [(44, "informe-verificacion-ci", self.head, output.read_text(encoding="utf-8"))])
        text = output.read_text(encoding="utf-8")
        self.assertIn("**Resultado global:** con comprobaciones fallidas.", text)
        self.assertIn("| 1 | 1 | 0 | 0 | 0 | 0 |", text)
        self.assertIn("| `ci-backend` | PASS | job de Actions | 4 m 12 s | GitHub Actions |", text)
        self.assertIn("| `ci-frontend › Run unit tests` | FAIL | paso de Actions | 1 m 30 s | Actions |", text)
        self.assertIn("#### `ci-frontend` — FAIL · [registro](https://github.com/fransogrt/transporte/actions/runs/501/jobs/2)", text)
        self.assertIn("- Paso «Check that the integration tests ran»: PASS.", text)
        self.assertIn("- `CatalogIntegrationTest`: 21 pruebas, 0 fallos, 0 errores, 0 omitidas.", text)
        self.assertIn("- `ci-backend`: 26 pruebas, 0 fallos, 0 errores, 21 omitidas.", text)
        self.assertIn("- `ci-frontend › Run unit tests`: 67 pruebas, 67 superadas, 0 fallidas, 0 omitidas, 11 archivos de prueba.", text)
        self.assertIn("- `ci-frontend › Build` — NOT_APPLICABLE: paso omitido por su condición de ejecución.", text)
        self.assertNotIn("## Capturas", text)
        self.assertIn("[ejecución de Actions](https://github.com/fransogrt/transporte/actions/runs/50147329319)", text)
        self.assertIn("## Enlaces", text)
        self.assertEqual((self.folder / "output.txt").read_text(), "published=true\n")

    def test_publish_failure_degrades_to_warning_and_keeps_the_markdown(self):
        self.api.error = common.Blocked("gh terminó con código 403")
        code, output, written = self.run_main()
        self.assertEqual(code, 0, "la evidencia no altera el resultado de las pruebas")
        self.assertEqual("".join(written).splitlines(),
                         ["::warning::No se pudo publicar informe-verificacion-ci en la PR: gh terminó con código 403"])
        self.assertTrue(output.exists())
        self.assertIn("ci-backend", output.read_text(encoding="utf-8"))
        self.assertEqual((self.folder / "output.txt").read_text(), "published=false\n")

    def test_unexpected_error_never_fails_ci(self):
        self.api.jobs_data = None
        code, output, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertTrue("".join(written).startswith("::warning::No se pudo generar o publicar informe-verificacion-ci: error inesperado ("))
        self.assertTrue(output.exists(), "siempre queda un informe descargable")
        self.assertEqual((self.folder / "output.txt").read_text(), "published=false\n")

    def test_changed_head_or_closed_pr_is_not_published(self):
        for change in ({"state": "closed"}, {"head": {"sha": "f" * 40}}, {"base": {"sha": "0" * 40}}):
            with self.subTest(change=change):
                self.api.pull = dict(self.pull, **change)
                code, _, written = self.run_main()
                self.assertEqual(code, 0)
                self.assertEqual(self.api.published, [])
                self.assertIn("la PR se cerró o cambió su base o cabecera", "".join(written))

    def test_push_to_develop_keeps_the_report_without_publishing(self):
        code, output, written = self.run_main(GITHUB_EVENT_NAME="push", GITHUB_EVENT_PATH="")
        self.assertEqual(code, 0)
        self.assertEqual(self.api.published, [])
        self.assertEqual("".join(written), "")
        text = output.read_text(encoding="utf-8")
        self.assertIn(f"commit `{self.merge}` de `develop` (push, sin PR).", text)
        self.assertIn("se conserva como artefacto descargable", text)
        self.assertEqual((self.folder / "output.txt").read_text(), "published=false\n")

    def test_logs_come_from_each_finished_job_even_while_the_run_is_open(self):
        # `gh run view --log` rechaza una ejecución en curso: solo sirve el registro por job.
        api = ci_report.GitHub(Path.cwd(), "fransogrt/transporte")
        with patch.object(ci_report, "command", return_value=MAVEN) as command:
            self.assertEqual(counts.maven_log_counts(api.logs(1))["tests"], 26)
        command.assert_called_once_with(["gh", "api", "--allow-escape-sequences",
                                         "repos/fransogrt/transporte/actions/jobs/1/logs"], Path.cwd(), 180)

    def test_unreadable_logs_only_lose_the_counts(self):
        def fake_logs(job_id):
            raise common.Blocked("gh terminó con código 1")

        self.api.logs = fake_logs
        evidence = ci_report.build(self.env, self.api)
        by_name = {item["name"]: item for item in evidence["results"]}
        self.assertNotIn("counts", by_name["ci-backend"])
        self.assertEqual(by_name["ci-backend"]["status"], "PASS")
        self.assertEqual(evidence["integration"], [{"step": "Check that the integration tests ran", "status": "PASS"}])

    def test_annotations_are_single_line_and_escape_percent(self):
        self.api.error = common.Blocked("falló el 50% por\npermisos insuficientes")
        code, _, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual("".join(written),
                         "::warning::No se pudo publicar informe-verificacion-ci en la PR: falló el 50%25 por%0Apermisos insuficientes\n")

    def test_unknown_conclusions_are_never_pass(self):
        self.assertEqual(ci_report.status_of("success"), "PASS")
        self.assertEqual(ci_report.status_of("timed_out"), "FAIL")
        self.assertEqual(ci_report.status_of("cancelled"), "BLOCKED")
        self.assertEqual(ci_report.status_of("skipped"), "NOT_APPLICABLE")
        for unknown in (None, "", "in_progress", "action_required", "neutral"):
            self.assertEqual(ci_report.status_of(unknown), "PENDING")
        self.assertIsNone(ci_report.seconds(None, None))


if __name__ == "__main__":
    unittest.main()
