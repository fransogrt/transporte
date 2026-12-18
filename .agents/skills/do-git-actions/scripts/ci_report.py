#!/usr/bin/env python3
"""Genera el informe de verificación de CI. La publicación en la PR va en un job aparte del workflow."""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from datetime import datetime
from pathlib import Path

import counts
import evidence
import report
from common import Blocked, command, gh_json

CI_ARTIFACT = evidence.CI_ARTIFACT
# Conclusión de un job o paso de Actions → estado del informe. Una conclusión
# desconocida o ausente nunca se presenta como superada.
CONCLUSIONS = {"success": "PASS", "failure": "FAIL", "timed_out": "FAIL", "cancelled": "BLOCKED",
               "skipped": "NOT_APPLICABLE"}
REASONS = {"timed_out": "agotó el tiempo máximo", "cancelled": "cancelada"}
INTEGRATION_STEP = re.compile(r"integrat", re.I)
SYSTEM_STEP = re.compile(r"^(Set up job|Post |Complete job)")
SKIPPED_STEP = "paso omitido por su condición de ejecución"


class GitHub:
    """Lecturas de la ejecución; las pruebas inyectan un doble."""

    def __init__(self, cwd: Path, repository: str):
        self.cwd, self.repository = cwd, repository

    def jobs(self, run_id: str) -> list[dict]:
        return gh_json(self.cwd, "api", f"repos/{self.repository}/actions/runs/{run_id}/jobs?per_page=100").get("jobs", [])

    def logs(self, job_id: int) -> str:
        # Registro de un job ya terminado, aunque la ejecución siga en curso (este job). Los
        # registros llevan secuencias de terminal y gh exige permitirlos para volcarlos.
        return command(["gh", "api", "--allow-escape-sequences",
                        f"repos/{self.repository}/actions/jobs/{job_id}/logs"], self.cwd, 180)


def status_of(conclusion: str | None) -> str:
    return CONCLUSIONS.get(conclusion or "", "PENDING")


def annotation(text: str) -> str:
    """Mensaje de una sola línea para `::warning::`; GitHub exige escapar `%` y los saltos de línea."""
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def seconds(start: str | None, end: str | None) -> int | None:
    try:
        return max(0, int((datetime.fromisoformat(end.replace("Z", "+00:00"))
                           - datetime.fromisoformat(start.replace("Z", "+00:00"))).total_seconds()))
    except (AttributeError, TypeError, ValueError):
        return None


def job_results(api: GitHub, run_id: str, skip: tuple[str, ...] = ()) -> tuple[list[dict], list[dict]]:
    """Filas de jobs y pasos con su conclusión y duración reales, y lo relativo a integración.

    `skip` son los jobs de evidencia: aún en ejecución cuando se genera el informe, no pueden
    describirse a sí mismos ni dejar el veredicto en «incompleta»."""
    results, integration = [], []
    for job in api.jobs(run_id):
        conclusion = job.get("conclusion")
        name = str(job.get("name") or job.get("id"))
        if name in skip:
            continue
        logs = ""
        if conclusion in ("success", "failure") and job.get("id"):
            try:
                logs = api.logs(job["id"])
            except Blocked:
                logs = ""
        row = {"name": name, "status": status_of(conclusion), "kind": "job", "description": "job de Actions",
               "source": "GitHub Actions", "url": job.get("html_url"),
               "durationSeconds": seconds(job.get("started_at"), job.get("completed_at"))}
        if conclusion in REASONS:
            row["reason"] = REASONS[conclusion]
        totals = counts.maven_log_counts(logs)
        if totals:
            row["counts"] = totals
        results.append(row)
        summary = counts.vitest_counts(logs)
        for step in job.get("steps") or []:
            title = str(step.get("name"))
            item = {"name": f"{name} › {title}", "status": status_of(step.get("conclusion")), "kind": "step",
                    "description": "paso de Actions", "source": "Actions",
                    "durationSeconds": seconds(step.get("started_at"), step.get("completed_at"))}
            # Los pasos internos del runner solo interesan cuando fallan.
            if SYSTEM_STEP.search(title) and item["status"] in ("PASS", "NOT_APPLICABLE"):
                continue
            if item["status"] == "NOT_APPLICABLE":
                item["reason"] = SKIPPED_STEP
            if conclusion in REASONS and item["status"] in ("FAIL", "BLOCKED"):
                item["reason"] = REASONS[conclusion]
            if summary and "test" in title.lower():
                item["counts"] = summary
            if INTEGRATION_STEP.search(title):
                integration.append({"step": title, "status": item["status"]})
            results.append(item)
        integration.extend({"class": found["class"], **found} for found in counts.integration_results(logs))
    return results, integration


def build(env: dict[str, str], api: GitHub) -> dict:
    """Evidencia de la ejecución: qué probó Actions y con qué resultado real."""
    payload = json.loads(Path(env["GITHUB_EVENT_PATH"]).read_text(encoding="utf-8")) if env.get("GITHUB_EVENT_PATH") else {}
    pull = payload.get("pull_request") or {}
    number = pull.get("number") if env.get("GITHUB_EVENT_NAME") == "pull_request" else None
    repository = env.get("GITHUB_REPOSITORY", "")
    run_id = str(env.get("GITHUB_RUN_ID") or "")
    run_sha = str(env.get("GITHUB_SHA") or "")
    head = (pull.get("head") or {}).get("sha") if number else None
    base = (pull.get("base") or {}).get("sha") if number else None
    results, integration = job_results(api, run_id, tuple(env.get("CI_EVIDENCE_JOBS", "").split()))
    if number:
        tested = (f"merge sintético `{run_sha}` de la cabecera `{head}` sobre `{(pull.get('base') or {}).get('ref')}` "
                  f"en `{base}`. Actions prueba esa fusión, no la cabecera por sí sola.")
        branch, notes = (pull.get("head") or {}).get("ref"), []
    else:
        tested = f"commit `{run_sha}` de `develop` (push, sin PR)."
        branch = "develop"
        notes = ["Ejecución sin pull request: el informe se conserva como artefacto descargable de esta ejecución."]
    notes.append("CI verifica el backend y el frontend completos; no filtra por rutas.")
    return {"origin": f"GitHub Actions (ejecución {run_id})", "generatedAt": report.now(), "repository": repository,
            "branch": branch, "sha": head or run_sha, "base": {"ref": "develop", "sha": base} if number else None,
            "pullRequest": number, "testedState": tested, "results": results, "integration": integration,
            "captures": None, "attachments": False, "capturesMissing": None, "notes": notes,
            "links": {"ejecución de Actions": f"{env.get('GITHUB_SERVER_URL', 'https://github.com')}/{repository}/actions/runs/{run_id}"}}


def write_report(output: Path, data: dict, warnings: list[str]) -> None:
    """Escribe el Markdown ya ocultado: es a la vez el respaldo descargable y lo que se publica."""
    try:
        text = report.redact(report.markdown(data))
        if report.leaked(text):
            raise Blocked("el informe contiene posibles credenciales que no se pudieron ocultar")
    except Blocked as exc:
        warnings.append(f"No se generó {CI_ARTIFACT}: {exc}")
        text = f"# Informe de verificación de CI\n\nNo se pudo generar.\n\n- {'\n- '.join(warnings)}\n"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(text, encoding="utf-8")


def write_notice(output: Path, warnings: list[str]) -> None:
    """Deja un Markdown descargable que explica por qué no hay informe; si no puede, solo avisa."""
    try:
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(f"# Informe de verificación de CI\n\nNo se pudo generar.\n\n- {'\n- '.join(warnings)}\n",
                          encoding="utf-8")
    except OSError:
        notice = f"No se generó {CI_ARTIFACT}: no se pudo escribir el Markdown"
        if notice not in warnings:
            warnings.append(notice)


def generate(output: Path, warnings: list[str]) -> None:
    env = dict(os.environ)
    api = GitHub(Path.cwd(), env.get("GITHUB_REPOSITORY", ""))
    try:
        data = build(env, api)
    except Blocked as exc:  # Un fallo esperado de lectura conserva su causa.
        warnings.append(f"No se generó {CI_ARTIFACT}: {exc}")
        write_notice(output, warnings)
    except Exception as exc:  # La evidencia de CI nunca altera el resultado de las pruebas.
        warnings.append(f"No se generó {CI_ARTIFACT}: error inesperado ({type(exc).__name__})")
        write_notice(output, warnings)
    else:
        try:
            write_report(output, data, warnings)
        except Exception as exc:  # Sea un disco lleno o un defecto, nunca se pierde el aviso.
            warnings.append(f"No se generó {CI_ARTIFACT}: fallo al escribir el informe ({type(exc).__name__})")
            write_notice(output, warnings)


def main(argv: list[str] | None = None) -> int:
    """Genera el informe y termina siempre con 0 y con aviso. La publicación la hace un job aparte, sin código de la PR."""
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, help="Ruta del informe Markdown")
    options = parser.parse_args(argv)
    warnings: list[str] = []
    try:
        generate(Path(options.output), warnings)
    except Exception as exc:  # Última barrera: nada de la evidencia termina en error ni sin aviso.
        warnings.append(f"No se generó {CI_ARTIFACT}: error inesperado ({type(exc).__name__})")
    for warning in warnings:
        try:
            print(f"::warning::{annotation(warning)}")
        except Exception:  # Una salida cerrada tampoco deja terminar el paso con error.
            pass
    return 0


if __name__ == "__main__":
    sys.exit(main())
