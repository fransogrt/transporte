"""Ocultación de credenciales en informes: ningún valor queda libre por su aspecto y los recuentos se conservan. Sin GitHub real."""
import sys
import unittest
from pathlib import Path

SCRIPTS = Path(__file__).resolve().parents[1] / "scripts"
sys.path.insert(0, str(SCRIPTS))
import report  # noqa: E402

ENV = {"TERRITORIAL_DB_TEST_PASSWORD": "otro-valor-largo", "PATH": "/usr/bin"}
# Recuentos tal y como aparecen en los informes y en las salidas de Maven y Vitest: van en campos
# que no nombran una credencial.
COUNTS = (
    "Tests run: 85, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.294 s -- in es.x.TerritorialContractTest",
    "Test Files  11 passed (11)",
    "Tests  67 passed (67)",
    "- `ci-backend`: 26 pruebas, 0 fallos, 0 errores, 21 omitidas.",
    "- `npm:test`: 67 pruebas, 67 superadas, 0 fallidas, 0 omitidas, 11 archivos de prueba.",
    "| `npm:test` | PASS | `npm run test` | 12 s | ejecutada ahora |",
    "- Paso «Check that the integration tests ran»: PASS.",
    "| PASS | FAIL | PENDING | BLOCKED | NOT_CONFIGURED | NOT_APPLICABLE |",
    "**Resultado global:** todas las comprobaciones ejecutadas superadas.",
)


class RedactionTests(unittest.TestCase):
    def test_credential_fields_are_hidden_whatever_the_value_looks_like(self):
        # Un campo de credencial se oculta siempre: corto, numérico o con aspecto de recuento.
        for secret, text in (("123456", "pass=123456"), ("1", "pwd=1"), ("85", "pass=85"), ("67", "Pass: 67"),
                             ("123456", "PWD=123456"), ("123456", "--pass 123456"), ("000000", "pass: 000000"),
                             ("123456", '"pwd": "123456"'), ("4321", "pwd=4321, otro=1")):
            with self.subTest(text=text):
                clean = report.redact(text, ENV)
                self.assertNotIn(secret, clean)
                self.assertIn(report.HIDDEN, clean)
                self.assertFalse(report.leaked(text, ENV), "tras ocultar no queda ningún posible secreto")
                self.assertEqual(report.redact(clean, ENV), clean, "la ocultación es idempotente")

    def test_counts_outside_credential_fields_are_kept(self):
        for text in COUNTS:
            with self.subTest(text=text):
                self.assertEqual(report.redact(text, ENV), text)
                self.assertFalse(report.leaked(text, ENV))

    def test_report_text_hides_numeric_credentials_before_being_kept_or_published(self):
        # Misma transformación que aplican el informe local (y su respaldo temporal) y el Markdown
        # de CI (respaldo descargable y cuerpo publicado): ocultar antes de escribir.
        data = {"origin": "GitHub Actions", "repository": "fransogrt/transporte", "branch": "feature/x", "sha": "d" * 40,
                "results": [{"name": "ci-frontend › despliegue pass=123456", "status": "FAIL", "kind": "step",
                             "description": "paso de Actions", "exitCode": 1, "excerpt": ["Error: pwd=654321 rechazada"]},
                            {"name": "npm:test", "status": "PASS", "command": ["npm", "run", "test"],
                             "counts": {"tests": 67, "passed": 67, "failed": 0, "skipped": 0, "files": 11}}],
                "notes": ["Nota libre del agente: pass=000000"]}
        text = report.redact(report.markdown(data))
        for secret in ("pass=123456", "pwd=654321", "pass=000000"):
            self.assertNotIn(secret, text)
        self.assertIn("pass=[oculto]", text)
        self.assertIn("pwd=[oculto]", text)
        self.assertIn("- `npm:test`: 67 pruebas, 67 superadas, 0 fallidas, 0 omitidas, 11 archivos de prueba.", text)
        self.assertIn("| `npm:test` | PASS | `npm run test` | — | ejecutada ahora |", text)
        self.assertFalse(report.leaked(text))
        self.assertEqual(report.redact(text), text)


if __name__ == "__main__":
    unittest.main()
