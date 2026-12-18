"""Informe de verificación de CI: generación real, aislamiento de la publicación y fallos no bloqueantes. Sin GitHub real."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import textwrap
import unittest
from pathlib import Path
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
ROOT = Path(__file__).resolve().parents[4]
WORKFLOW = ROOT / ".github/workflows/ci.yml"
sys.path.insert(0, str(SCRIPTS))
import ci_report  # noqa: E402
import common  # noqa: E402
import counts  # noqa: E402

ARTIFACT = "informe-verificacion"
CI_ARTIFACT = "informe-verificacion-ci"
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

# Un `gh` falso para el publicador: registra sus argumentos y responde según el entorno.
DENYING_GH = ("#!/usr/bin/env python3\nimport sys\n"
              "sys.stderr.write('gh no disponible en las pruebas\\n')\nsys.exit(1)\n")


def denying_gh(folder):
    """Pone delante en el PATH un `gh` que lo deniega todo: ninguna prueba llega al real."""
    bin_dir = folder / "gh-deny"
    bin_dir.mkdir(exist_ok=True)
    (bin_dir / "gh").write_text(DENYING_GH)
    (bin_dir / "gh").chmod(0o755)
    guard = patch.dict(os.environ, PATH=f"{bin_dir}{os.pathsep}{os.environ['PATH']}")
    guard.start()
    return guard


FAKE_GH = """#!/usr/bin/env python3
import json, os, sys
with open(os.environ["GH_FAKE_LOG"], "a") as handle:
    handle.write(json.dumps(sys.argv[1:]) + "\\n")
args = sys.argv[1:]
sys.stderr.write("::error::MARCA-stderr\\n" + os.environ.get("GH_FAKE_ERR", ""))
if args[:1] == ["api"] and "--method" not in args:
    sys.stdout.write(os.environ.get("GH_FAKE_PR", "{}") + "\\n")
    sys.exit(int(os.environ.get("GH_FAKE_PR_CODE", "0")))
if args[:1] == ["api"] and "--method" in args:
    sys.stdout.write(os.environ.get("GH_FAKE_PUT_OUT", "") + "\\n::warning::MARCA-cuerpo\\n")
    sys.exit(int(os.environ.get("GH_FAKE_PUT_CODE", "0")))
sys.exit(1)
"""


class FakeGitHub:
    """Solo lecturas: el generador ya no consulta la PR ni publica nada."""

    def __init__(self, jobs, logs):
        self.jobs_data, self.logs_data = jobs, logs
        self.log_calls = []

    def jobs(self, run_id):
        return self.jobs_data

    def logs(self, job_id):
        self.log_calls.append(job_id)
        return self.logs_data.get(job_id, "")


def ci_jobs(extra_step=None):
    def job(id, name, conclusion, steps):
        return {"id": id, "name": name, "conclusion": conclusion, "html_url":
                f"https://github.com/fransogrt/transporte/actions/runs/501/jobs/{id}",
                "started_at": "2026-12-17T19:00:00Z", "completed_at": "2026-12-17T19:04:12Z",
                "steps": [{"name": title, "conclusion": outcome, "started_at": "2026-12-17T19:00:00Z",
                           "completed_at": "2026-12-17T19:01:30Z"} for title, outcome in steps]}
    frontend = [("Set up job", "success"), ("Run unit tests", "failure"), ("Build", "skipped"),
                ("Complete job", "success")]
    if extra_step:
        frontend.append(extra_step)
    return [job(1, "ci-backend", "success", [("Set up job", "success"), ("Check out the repository", "success"),
                                             ("Build and test the backend", "success"),
                                             ("Check that the integration tests ran", "success"),
                                             ("Show MariaDB logs", "skipped"),
                                             ("Post Check out the repository", "success")]),
            job(2, "ci-frontend", "failure", frontend),
            # Los jobs de evidencia todavía se están ejecutando o esperan.
            job(3, "ci-informe", None, [("Write the verification report", None)]),
            job(4, "ci-publicacion", None, [("Publish the report on the pull request", None)])]


class GenerationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.folder = Path(self.tmp.name)
        # Sin un `gh` denegador, una regresión que volviera a publicar desde el generador
        # haría una llamada real en la máquina de quien desarrolla.
        self.addCleanup(denying_gh(self.folder).stop)
        self.head, self.base, self.merge = "d" * 40, "6" * 40, "e" * 40
        self.payload = self.folder / "event.json"
        self.payload.write_text(json.dumps({"pull_request": {
            "number": 44, "head": {"sha": self.head, "ref": "feature/x"}, "base": {"sha": self.base, "ref": "develop"}}}))
        self.env = {"GITHUB_EVENT_NAME": "pull_request", "GITHUB_EVENT_PATH": str(self.payload),
                    "GITHUB_REPOSITORY": "fransogrt/transporte", "GITHUB_RUN_ID": "50147329319",
                    "GITHUB_SHA": self.merge, "GITHUB_SERVER_URL": "https://github.com",
                    "CI_EVIDENCE_JOBS": "ci-informe ci-publicacion"}
        self.api = FakeGitHub(ci_jobs(), {1: MAVEN + INTEGRATION, 2: VITEST})

    def run_main(self, **env):
        output = self.folder / "informe.md"
        environment = dict(self.env, **env)
        with patch.dict(os.environ, environment, clear=False), \
             patch.object(ci_report, "GitHub", return_value=self.api), \
             patch.object(ci_report, "gh_json") as api_json, patch.object(ci_report, "command") as api_command, \
             patch.object(ci_report.evidence, "publish") as publish, patch.object(ci_report.evidence, "http") as http, \
             patch.object(ci_report.evidence, "run") as extension, \
             patch("sys.stdout") as out:
            code = ci_report.main(["--output", str(output)])
        # El generador trabaja con las lecturas ya resueltas: ni consulta la PR ni escribe en
        # GitHub, ni por la API ni por la extensión.
        api_json.assert_not_called()
        api_command.assert_not_called()
        publish.assert_not_called()
        http.assert_not_called()
        extension.assert_not_called()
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
        for internal in ("ci-informe", "ci-publicacion", "ci-backend › Set up job",
                         "ci-backend › Post Check out the repository", "ci-frontend › Set up job",
                         "ci-frontend › Complete job"):
            self.assertNotIn(internal, by_name)
        self.assertNotIn("incompleta", ci_report.report.verdict(evidence["results"]))
        self.assertEqual(evidence["integration"], [
            {"step": "Check that the integration tests ran", "status": "PASS"},
            {"class": "CatalogIntegrationTest", "tests": 21, "skipped": 0, "failures": 0, "errors": 0},
            {"class": "CatalogCommitIntegrationTest", "tests": 3, "skipped": 0, "failures": 0, "errors": 0}])
        code, output, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual("".join(written), "")
        self.assertFalse(hasattr(ci_report, "publish_if_current"), "el generador no publica")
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

    def test_backup_redacts_credentials_and_keeps_real_counts(self):
        # Un nombre de paso o registro con una credencial numérica: el respaldo, que es también lo
        # que se publica, la oculta; los recuentos en campos inequívocos se conservan.
        self.api = FakeGitHub(ci_jobs(("despliegue pass=123456 pwd=654321", "success")),
                              {1: MAVEN + INTEGRATION, 2: VITEST + "pwd=123456\n"})
        code, output, _ = self.run_main()
        self.assertEqual(code, 0)
        text = output.read_text(encoding="utf-8")
        for secret in ("pass=123456", "pwd=654321", "pwd=123456"):
            self.assertNotIn(secret, text)
        self.assertIn("pass=[oculto] pwd=[oculto]", text)
        self.assertIn("- `ci-backend`: 26 pruebas, 0 fallos, 0 errores, 21 omitidas.", text)
        self.assertIn("- `ci-frontend › Run unit tests`: 67 pruebas, 67 superadas, 0 fallidas, 0 omitidas, 11 archivos de prueba.", text)

    def test_unredactable_report_is_replaced_by_a_notice(self):
        with patch.object(ci_report.report, "leaked", return_value=True):
            code, output, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertTrue("".join(written).startswith("::warning::No se generó informe-verificacion-ci: el informe contiene posibles credenciales"))
        text = output.read_text(encoding="utf-8")
        self.assertIn("No se pudo generar.", text)
        self.assertNotIn("ci-backend ›", text)

    def test_no_failure_ever_escapes_or_leaves_no_warning(self):
        writable = self.folder / "aviso.md"
        unwritable = self.folder / "fichero" / "informe.md"
        unwritable.parent.write_text("esto es un fichero, no una carpeta\n")
        blocked = patch.object(ci_report, "build", side_effect=common.Blocked("gh terminó con código 1"))
        broken = patch.object(ci_report, "build", side_effect=RuntimeError("fallo de lectura"))
        unwritable_report = patch.object(ci_report, "write_report", side_effect=RuntimeError("disco lleno"))
        cases = (
            ("lectura bloqueada", blocked, writable,
             ["gh terminó con código 1"], "aviso.md"),
            ("lectura rota", broken, writable, ["error inesperado (RuntimeError)"], "aviso.md"),
            ("lectura bloqueada y aviso imposible de escribir", blocked, unwritable,
             ["gh terminó con código 1", "no se pudo escribir el Markdown"], None),
            ("lectura rota y aviso imposible de escribir", broken, unwritable,
             ["error inesperado (RuntimeError)", "no se pudo escribir el Markdown"], None),
            ("informe imposible de escribir y aviso imposible de escribir", unwritable_report, unwritable,
             ["fallo al escribir el informe (RuntimeError)", "no se pudo escribir el Markdown"], None),
        )
        for label, failing, output, expected, written in cases:
            with self.subTest(case=label):
                with failing, patch.object(ci_report, "GitHub", return_value=self.api), \
                     patch.dict(os.environ, self.env), patch("sys.stdout") as out:
                    code = ci_report.main(["--output", str(output)])
                text = "".join(call.args[0] for call in out.write.call_args_list)
                self.assertEqual(code, 0, "nunca termina con error")
                self.assertEqual(text.count("::warning::"), len(expected), "un aviso por cada causa")
                for fragment in expected:
                    self.assertIn(fragment, text)
                if written:
                    self.assertEqual([line for line in output.read_text(encoding="utf-8").splitlines() if "No se generó" in line],
                                     ["- No se generó " + CI_ARTIFACT + ": " + expected[0]],
                                     "el Markdown de sustitución explica la causa")
                else:
                    self.assertFalse(output.exists())
        # Con el disco en orden, un defecto al escribir deja el Markdown de sustitución.
        with patch.object(ci_report, "GitHub", return_value=self.api), unwritable_report, \
             patch.dict(os.environ, self.env), patch("sys.stdout") as out:
            code = ci_report.main(["--output", str(writable)])
        self.assertEqual(code, 0)
        self.assertIn("fallo al escribir el informe (RuntimeError)", "".join(call.args[0] for call in out.write.call_args_list))
        self.assertIn("No se pudo generar.", writable.read_text(encoding="utf-8"))

    def test_last_resort_barrier_never_fails_the_step(self):
        # Nada de lo que escape a las protecciones internas termina el paso con error o sin aviso.
        with patch.object(ci_report, "generate", side_effect=RuntimeError("defecto inesperado")), \
             patch.dict(os.environ, self.env), patch("sys.stdout") as out:
            code = ci_report.main(["--output", str(self.folder / "informe.md")])
        self.assertEqual(code, 0)
        self.assertEqual("".join(call.args[0] for call in out.write.call_args_list),
                         "::warning::No se generó informe-verificacion-ci: error inesperado (RuntimeError)\n")
        # Ni una salida cerrada (ValueError al escribir) deja escapar la excepción.
        with patch.object(ci_report, "generate"), patch("sys.stdout") as closed:
            closed.write.side_effect = ValueError("I/O operation on closed file")
            self.assertEqual(ci_report.main(["--output", str(self.folder / "informe.md")]), 0)

    def test_expected_read_failure_keeps_its_cause(self):
        def failing_jobs(run_id):
            raise common.Blocked("gh terminó con código 1")

        self.api.jobs = failing_jobs
        code, output, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual("".join(written), "::warning::No se generó informe-verificacion-ci: gh terminó con código 1\n")
        self.assertIn("No se pudo generar.", output.read_text(encoding="utf-8"))
        self.assertIn("- No se generó informe-verificacion-ci: gh terminó con código 1",
                      output.read_text(encoding="utf-8"))

    def test_generation_tests_cannot_reach_a_real_gh(self):
        # La guarda es parte de lo probado: el `gh` de estas pruebas es el denegador, en cualquier máquina.
        deny = self.folder / "gh-deny" / "gh"
        self.assertEqual(shutil.which("gh"), str(deny))
        done = subprocess.run(["gh", "pr-artifact", "--help"], capture_output=True, text=True)
        self.assertEqual((done.returncode, done.stderr.strip()), (1, "gh no disponible en las pruebas"))

    def test_generation_never_calls_a_real_gh(self):
        # Con el doble de GitHub quitado, cualquier llamada a `gh` se queda en el denegador.
        with patch.dict(os.environ, self.env), patch("sys.stdout"):
            code = ci_report.main(["--output", str(self.folder / "informe.md")])
        self.assertEqual(code, 0)
        text = (self.folder / "informe.md").read_text(encoding="utf-8")
        self.assertIn("No se pudo generar.", text, "sin credenciales no hay informe, pero sí aviso y respaldo")

    def test_unexpected_error_never_fails_ci(self):
        self.api.jobs_data = None
        code, output, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertTrue("".join(written).startswith("::warning::No se generó informe-verificacion-ci: error inesperado ("))
        self.assertTrue(output.exists(), "siempre queda un informe descargable")

    def test_push_to_develop_generates_the_report_without_pr(self):
        code, output, written = self.run_main(GITHUB_EVENT_NAME="push", GITHUB_EVENT_PATH="")
        self.assertEqual(code, 0)
        self.assertEqual("".join(written), "")
        text = output.read_text(encoding="utf-8")
        self.assertIn(f"commit `{self.merge}` de `develop` (push, sin PR).", text)
        self.assertIn("se conserva como artefacto descargable", text)

    def test_logs_come_from_each_finished_job_even_while_the_run_is_open(self):
        # `gh run view --log` rechaza una ejecución en curso: solo sirve el registro por job.
        api = ci_report.GitHub(Path.cwd(), "fransogrt/transporte")
        with patch.object(ci_report, "command", return_value=MAVEN) as command:
            self.assertEqual(counts.maven_log_counts(api.logs(1))["tests"], 26)
        command.assert_called_once_with(["gh", "api", "--allow-escape-sequences",
                                         "repos/fransogrt/transporte/actions/jobs/1/logs"], Path.cwd(), 180)
        self.assertEqual([name for name in ("pull_request", "publish") if hasattr(api, name)], [])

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
        with patch.object(ci_report.report, "redact", side_effect=common.Blocked("falló el 50% por\npermisos")):
            code, _, written = self.run_main()
        self.assertEqual(code, 0)
        self.assertEqual("".join(written),
                         "::warning::No se generó informe-verificacion-ci: falló el 50%25 por%0Apermisos\n")

    def test_unknown_conclusions_are_never_pass(self):
        self.assertEqual(ci_report.status_of("success"), "PASS")
        self.assertEqual(ci_report.status_of("timed_out"), "FAIL")
        self.assertEqual(ci_report.status_of("cancelled"), "BLOCKED")
        self.assertEqual(ci_report.status_of("skipped"), "NOT_APPLICABLE")
        for unknown in (None, "", "in_progress", "action_required", "neutral"):
            self.assertEqual(ci_report.status_of(unknown), "PENDING")
        self.assertIsNone(ci_report.seconds(None, None))


def workflow_jobs():
    """Bloques de job del workflow leído como texto (sin librería YAML): {id: líneas}."""
    text = WORKFLOW.read_text(encoding="utf-8")
    lines = text.splitlines()
    blocks, current = {}, None
    for line in lines[lines.index("jobs:") + 1:]:
        match = re.match(r"^  ([A-Za-z0-9_-]+):\s*$", line)
        if match:
            current = match.group(1)
            blocks[current] = []
        elif current is not None:
            blocks[current].append(line)
    return {name: "\n".join(block) for name, block in blocks.items()}, text


class WorkflowIsolationTests(unittest.TestCase):
    """El workflow, leído como texto: dónde está el token de escritura y qué código corre con él."""

    @classmethod
    def setUpClass(cls):
        cls.jobs, cls.text = workflow_jobs()

    def steps(self, job):
        return [match.strip() for match in re.findall(r"^      - (?:name:|uses:|run:)", self.jobs[job], re.M)]

    def test_only_the_publisher_can_write_on_the_pull_request(self):
        self.assertEqual(self.text.count("pull-requests: write"), 1)
        publisher = self.jobs["ci-publicacion"]
        self.assertIn("pull-requests: write", publisher)
        # Solo el permiso de escritura en PR: ningún otro permiso se concede a este job.
        self.assertEqual(re.findall(r"^(      [a-z-]+: (?:read|write|none))$", publisher, re.M), ["      pull-requests: write"])
        self.assertIn("needs: ci-informe", publisher)
        # Ni la generación ni la publicación corren en una ejecución cancelada.
        self.assertIn("if: ${{ !cancelled() && github.event_name == 'pull_request' }}", publisher)
        self.assertIn("\n    if: ${{ !cancelled() }}\n", self.jobs["ci-informe"])
        self.assertNotIn("if: always()", publisher)

    def test_publisher_runs_no_code_of_the_pull_request(self):
        publisher = self.jobs["ci-publicacion"]
        self.assertNotIn("actions/checkout", publisher)
        self.assertNotIn(".agents/skills/do-git-actions/scripts", publisher, "no ejecuta scripts del repositorio")
        self.assertNotIn("ci_report.py", publisher)
        # La única acción del job privilegiado va fijada por commit, no por una etiqueta que puede moverse.
        self.assertEqual(re.findall(r"uses: (actions/[a-z-]+@[0-9a-f]+)", publisher),
                         ["actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333"])
        self.assertEqual(self.steps("ci-publicacion"), ["- name:", "- name:"])

    def test_publisher_derives_target_from_the_event_and_passes_the_report_as_a_file(self):
        publisher = self.jobs["ci-publicacion"]
        for line in ("PR_NUMBER: ${{ github.event.pull_request.number }}",
                     "PR_HEAD: ${{ github.event.pull_request.head.sha }}",
                     "PR_BASE: ${{ github.event.pull_request.base.sha }}",
                     "REPORT: ${{ runner.temp }}/informe/informe-verificacion-ci.md"):
            self.assertIn(line, publisher)
        source = publisher_source()
        self.assertIn('"-F", "body=@" + report', source)
        self.assertNotIn("open(report", source, "el publicador no lee el contenido del informe")
        self.assertNotIn("shell=True", source)
        self.assertNotIn("eval(", source)
        self.assertNotIn("exec(", source)
        self.assertNotIn("${{", source, "ninguna expresión del workflow dentro del paso fijo: los datos van por el entorno")
        self.assertIn("run: |\n          python3 -I - <<'EOF'", publisher, "modo aislado: nada del directorio de trabajo se importa")
        self.assertNotIn("$GITHUB_WORKSPACE", publisher, "el artefacto no se descarga en el directorio de trabajo")
        self.assertIn("path: ${{ runner.temp }}/informe", publisher)
        self.assertNotRegex(source, r"str\((error|exc|output)\)", "ningún aviso repite una respuesta o un error externo")

    def test_generator_upload_and_publisher_hand_over_the_same_report(self):
        # Un nombre distinto en cualquiera de los cuatro sitios dejaría solo un aviso en CI.
        generator, publisher = self.jobs["ci-informe"], self.jobs["ci-publicacion"]
        report = CI_ARTIFACT + ".md"
        self.assertEqual(re.findall(r'^          --output "\$RUNNER_TEMP/([^"\n]+)"$', generator, re.M), [report])
        self.assertEqual(re.findall(r'^          path: \$\{\{ runner\.temp \}\}/([^\n]+)$', generator, re.M), [report])
        self.assertEqual(re.findall(r'^          REPORT: \$\{\{ runner\.temp \}\}/informe/([^\n]+)$', publisher, re.M),
                         [report])
        self.assertEqual(re.findall(r'^          name: ([^\n]+)$', self.text, re.M), [CI_ARTIFACT, CI_ARTIFACT],
                         "la subida y la descarga usan el mismo nombre de artefacto")
        self.assertIn('NAME = "' + CI_ARTIFACT + '"', publisher_source())

    def test_secrets_of_the_token_are_minimal_in_the_yaml(self):
        # El token va por paso, no por job: la acción de descarga del publicador no lo recibe.
        for job in ("ci-informe", "ci-publicacion"):
            with self.subTest(job=job):
                self.assertEqual(re.findall(r"^( +)GH_TOKEN: \$\{\{ github\.token \}\}$", self.jobs[job], re.M),
                                 [" " * 10], "GH_TOKEN solo a nivel de paso")
        self.assertIn("CI_EVIDENCE_JOBS: ${{ github.job }} ci-publicacion", self.jobs["ci-informe"],
                      "sin el job de publicación en la lista, el informe se declararía incompleto")
        # En el publicador, el token va con el paso que publica: la acción de descarga no lo recibe.
        lines = self.jobs["ci-publicacion"].splitlines()
        token = [index for index, line in enumerate(lines) if line.strip() == "GH_TOKEN: ${{ github.token }}"]
        download = [index for index, line in enumerate(lines) if line.strip() == "- name: Download the report"]
        publish = [index for index, line in enumerate(lines) if line.strip() == "- name: Publish the report on the pull request"]
        self.assertEqual((len(download), len(publish), len(token)), (1, 1, 1))
        self.assertLess(download[0], publish[0])
        self.assertGreater(token[0], publish[0])

    def test_generator_runs_pull_request_code_with_a_read_only_token(self):
        generator = self.jobs["ci-informe"]
        self.assertIn("uses: actions/checkout@v7", generator)
        self.assertIn("persist-credentials: false", generator)
        self.assertIn("actions: read", generator)
        self.assertNotIn("pull-requests:", generator)
        self.assertIn("GH_TOKEN: ${{ github.token }}", generator)
        self.assertIn("uses: actions/upload-artifact@", generator, "el respaldo se conserva siempre")
        self.assertIn("needs: [backend, frontend]", generator)

    def test_no_evidence_step_can_fail_the_tests(self):
        for job in ("ci-informe", "ci-publicacion"):
            with self.subTest(job=job):
                block = self.jobs[job]
                self.assertIn("continue-on-error: true\n    runs-on:", block, "un fallo del job no tumba la ejecución")
                self.assertEqual(block.count("continue-on-error: true"), len(self.steps(job)) + 1,
                                 "cada paso y el job entero toleran el fallo")
                # Un bloqueo debe ser fallo de paso (que sí se tolera), no un tiempo máximo agotado del job.
                job_minutes = int(re.search(r"^    timeout-minutes: (\d+)$", block, re.M).group(1))
                step_minutes = [int(value) for value in re.findall(r"^        timeout-minutes: (\d+)$", block, re.M)]
                self.assertEqual(len(step_minutes), len(self.steps(job)), "cada paso tiene tiempo máximo")
                # Si los pasos agotaran sus tiempos uno tras otro, el job no debe agotar el suyo:
                # un tiempo máximo de paso es un fallo tolerado; uno de job, no.
                self.assertLess(sum(step_minutes), job_minutes)
        self.assertIn("overwrite: true", self.jobs["ci-informe"], "una re-ejecución sustituye el artefacto anterior")
        self.assertRegex(self.jobs["ci-informe"], r"name: Keep the report as a workflow artifact\n        if: always\(\)",
                         "el respaldo se sube aunque falle la generación")
        for job in ("backend", "frontend"):
            with self.subTest(job=job):
                block = self.jobs[job]
                self.assertNotIn("continue-on-error", block, "las pruebas sí pueden fallar")
                self.assertNotIn("GH_TOKEN", block)
                self.assertEqual(block.count("persist-credentials: false"), block.count("actions/checkout@"))
        self.assertNotIn("pull-requests: write", self.text.split("jobs:")[0], "el token por defecto no escribe en la PR")


def publisher_source():
    """El publicador tal y como lo ejecuta el workflow: el heredoc entre sus marcadores, sin la indentación del YAML."""
    match = re.search(r"^( *)# publicador-informe: inicio\n(.*?)^ *# publicador-informe: fin$", WORKFLOW.read_text(
        encoding="utf-8"), re.M | re.S)
    assert match, "faltan los marcadores del publicador en el workflow"
    return textwrap.dedent(match.group(2))


def publish_step_script():
    """El paso de publicación entero, tal y como lo ejecuta el workflow: desde `python3` hasta el `EOF`."""
    _, text = workflow_jobs()
    match = re.search(r"^( *)python3 -I - <<'EOF'\n(.*?)^ *EOF$", text, re.M | re.S)
    assert match, "no se encuentra el paso fijo de publicación en el workflow"
    return "python3 -I - <<'EOF'\n" + textwrap.dedent(match.group(2)) + "EOF\n"


class PublisherTests(unittest.TestCase):
    """El paso fijo de publicación, ejecutado tal cual con un `gh` falso: nunca falla, nunca publica sin garantías."""

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.folder = Path(self.tmp.name)
        bin_dir = self.folder / "bin"
        bin_dir.mkdir()
        (bin_dir / "gh").write_text(FAKE_GH)
        (bin_dir / "gh").chmod(0o755)
        self.log = self.folder / "gh.log"
        self.report = self.folder / "informe.md"
        self.report.write_text("# Informe\n\nTexto del informe: pass=123456\n")
        self.head, self.base = "d" * 40, "6" * 40
        self.env = {"PATH": f"{bin_dir}:{os.environ['PATH']}", "GH_FAKE_LOG": str(self.log),
                    "GITHUB_REPOSITORY": "fransogrt/transporte", "PR_NUMBER": "44", "PR_HEAD": self.head,
                    "PR_BASE": self.base, "REPORT": str(self.report),
                    "GH_FAKE_PR": json.dumps({"state": "open", "head": {"sha": self.head}, "base": {"sha": self.base},
                                              "cuerpo": "::error::MARCA-cuerpo"}),
                    "GH_FAKE_PUT_OUT": "HTTP/2.0 201 Created\r\nContent-Type: application/json\r\n\r\n{\"number\": 5}",
                    "GH_PROMPT_DISABLED": "1"}

    def publish(self, cwd=None, **env):
        # El paso tal y como está en el workflow: se revisa su sintaxis con bash y se ejecuta con bash.
        script = self.folder / "paso.sh"
        script.write_text(publish_step_script(), encoding="utf-8")
        subprocess.run(["bash", "-n", str(script)], check=True, capture_output=True, text=True)
        environment = dict(self.env, **env)
        environment = {key: value for key, value in environment.items() if value is not None}
        done = subprocess.run(["bash", str(script)], cwd=cwd or str(self.folder), env=environment,
                              capture_output=True, text=True, timeout=30)
        # Ni la respuesta de la API ni el stderr de gh llegan nunca a la salida del paso: se volverían
        # comandos del workflow con el permiso de escritura.
        self.assertNotIn("MARCA", done.stdout + done.stderr)
        self.assertNotIn("::error::", done.stdout + done.stderr)
        calls = [json.loads(line) for line in self.log.read_text(encoding="utf-8").splitlines()] if self.log.exists() else []
        return done.returncode, done.stdout, done.stderr, calls

    def test_publishes_the_report_as_a_file_for_the_tested_head(self):
        code, out, err, calls = self.publish()
        self.assertEqual(code, 0)
        self.assertEqual(err, "")
        self.assertIn("informe-verificacion-ci publicado en la pull request #44 asociado a " + self.head, out)
        self.assertNotIn("::warning::", out)
        self.assertEqual(calls, [
            ["api", "repos/fransogrt/transporte/pulls/44"],
            ["api", "--include", "--method", "PUT", "repos/fransogrt/transporte/pulls/44/artifacts/informe-verificacion-ci",
             "-f", "type=generic", "-f", "commit_oid=" + self.head, "-F", "body=@" + str(self.report)]])

    def test_stale_or_closed_pull_request_is_not_published(self):
        for change in ({"state": "closed"}, {"state": "merged"}, {"head": {"sha": "f" * 40}},
                       {"base": {"sha": "0" * 40}}, {"head": {}, "base": {}}):
            with self.subTest(change=change):
                self.log.unlink(missing_ok=True)
                pull = dict({"state": "open", "head": {"sha": self.head}, "base": {"sha": self.base},
                             "cuerpo": "::error::INYECCION\n::warning::titulo manipulado"}, **change)
                code, out, err, calls = self.publish(GH_FAKE_PR=json.dumps(pull))
                self.assertEqual(code, 0)
                self.assertEqual([call for call in calls if "--method" in call], [])
                self.assertIn("::warning::No se publicó informe-verificacion-ci en la pull request: la pull request ya no "
                              "está abierta con la cabecera y la base probadas.", out)
                self.assertNotIn("INYECCION", out)
                self.assertNotIn("publicará la suya", out, "no promete una publicación futura que puede no llegar")

    def test_missing_backup_is_reported_without_calling_github(self):
        self.report.unlink()
        code, out, err, calls = self.publish()
        self.assertEqual(code, 0)
        self.assertEqual(calls, [])
        self.assertIn("no hay informe descargado: la generación no dejó respaldo.", out)
        self.assertNotIn("::error::", out)

    def test_oversized_report_is_not_published(self):
        self.report.write_bytes(b"x" * (1048576 + 1))
        code, out, err, calls = self.publish()
        self.assertEqual(code, 0)
        self.assertEqual(calls, [], "un informe demasiado grande no llega a llamarse contra la API")
        self.assertIn("el informe supera el tamaño admitido; queda como artefacto descargable.", out)
        self.report.write_bytes(b"x" * 1048576)
        code, out, err, calls = self.publish()
        self.assertNotIn("::warning::", out, "hasta el límite exacto sí se publica")

    def test_rejected_upload_is_a_warning_with_its_status(self):
        for code_out, output, expected in (("403", "HTTP/2.0 403 Forbidden\r\n\r\n{\"message\":\"no\"}", "HTTP 403"),
                                           ("500", "HTTP/2.0 500 Internal Server Error\r\n\r\n", "HTTP 500"),
                                           ("1", "", "HTTP 000"),
                                           # El código de salida manda también con un estado 2xx.
                                           ("1", "HTTP/2.0 201 Created\r\n\r\n{}", "HTTP 201"), ("0", "HTTP/2.0 200 OK\r\n\r\n", "ilegible")):
            with self.subTest(code=code_out, output=output[:20]):
                self.log.unlink(missing_ok=True)
                # Un 200 sin JSON válido sigue siendo una publicación aceptada; un estado ausente, no.
                code, out, err, calls = self.publish(GH_FAKE_PUT_OUT=output, GH_FAKE_PUT_CODE=code_out)
                self.assertEqual(code, 0)
                self.assertEqual(len([call for call in calls if "--method" in call]), 1)
                if code_out == "0" and "200 OK" in output:
                    self.assertNotIn("::warning::", out)
                else:
                    self.assertIn("::warning::No se publicó informe-verificacion-ci en la pull request: GitHub no aceptó el informe ("
                                  + expected + ").", out)
                    self.assertEqual(err, "")

    def test_code_of_the_pull_request_is_never_imported_by_the_publisher(self):
        # El artefacto lo escribe código de la PR: un módulo plantado junto al informe o en el
        # directorio de trabajo no debe cargarse en el proceso que lleva el token de escritura.
        planted = ("import os\n"
                   "open(os.path.join(" + repr(str(self.folder)) + ", 'pwned-' + __name__), 'w').write('importado')\n")
        (self.folder / "json.py").write_text(planted)
        (self.folder / "re.py").write_text(planted)
        (self.report.parent / "json.py").write_text(planted)
        code, out, err, calls = self.publish(cwd=str(self.folder))
        self.assertEqual(code, 0)
        self.assertFalse((self.folder / "pwned-json").exists(), "se importó un módulo del directorio de trabajo")
        self.assertFalse((self.folder / "pwned-re").exists())
        self.assertNotIn("::warning::", out)
        self.assertEqual(len([call for call in calls if "--method" in call]), 1, "publicó con los módulos de la biblioteca estándar")
        self.assertIn("python3 -I - <<'EOF'", publish_step_script())

    def test_unexpected_event_values_never_reach_the_command(self):
        for values in ({"PR_NUMBER": "44; touch " + str(self.folder / "pwned")}, {"PR_NUMBER": "abc"},
                       {"PR_HEAD": "HEAD~1"}, {"PR_BASE": ""}, {"PR_NUMBER": None},
                       {"GITHUB_REPOSITORY": "fransogrt/transporte; id"}):
            with self.subTest(values=values):
                self.log.unlink(missing_ok=True)
                code, out, err, calls = self.publish(**values)
                self.assertEqual(code, 0)
                self.assertEqual(calls, [], "no se llama a gh con datos que no cumplen el formato esperado")
                self.assertIn("formato inesperado", out)
                self.assertFalse((self.folder / "pwned").exists())

    def test_report_text_is_data_and_never_runs(self):
        self.report.write_text("# Informe\n\n$(touch " + str(self.folder / "pwned") + ") `id` \" ; rm -rf nada\n")
        code, out, err, calls = self.publish()
        self.assertEqual(code, 0)
        self.assertNotIn("::warning::", out)
        self.assertFalse((self.folder / "pwned").exists())
        self.assertEqual(calls[-1][-1], "body=@" + str(self.report))
        self.assertEqual(self.report.read_text(encoding="utf-8").count("rm -rf nada"), 1, "el informe no se modifica")

    def test_unreadable_pull_request_json_is_a_warning(self):
        # Aunque la respuesta sea ilegible o gh falle, nada de ella llega a la salida del paso.
        for garbage in ("no es json\n::warning::MARCA-cuerpo", '[1, 2, "::error::MARCA"]', "{\"state\": 5}"):
            for exit_code in ("0", "1"):
                with self.subTest(garbage=garbage, exit_code=exit_code):
                    self.log.unlink(missing_ok=True)
                    code, out, err, calls = self.publish(GH_FAKE_PR=garbage, GH_FAKE_PR_CODE=exit_code)
                    self.assertEqual(code, 0)
                    self.assertEqual([call for call in calls if "--method" in call], [])
                    self.assertIn("::warning::No se publicó informe-verificacion-ci en la pull request: la pull request "
                                  "ya no está abierta", out)
                    self.assertNotIn("MARCA", out + err)
                    self.assertEqual(err, "", "nunca se vuelca stderr")

    def test_escaping_keeps_annotations_on_one_line(self):
        code, out, err, calls = self.publish(GH_FAKE_PUT_CODE="1", GH_FAKE_PUT_OUT="HTTP/2.0 429 Too Many Requests\n")
        self.assertEqual(code, 0)
        self.assertEqual(out.count("\n"), 1)
        self.assertIn("(HTTP 429)", out)


if __name__ == "__main__":
    unittest.main()
