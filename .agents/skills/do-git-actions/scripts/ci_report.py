#!/usr/bin/env python3
"""Escribe y publica el informe de verificación de CI como artefacto de la PR."""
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
    """Lecturas de la ejecución y publicación del artefacto; las pruebas inyectan un doble."""

    def __init__(self, cwd: Path, repository: str):
        self.cwd, self.repository = cwd, repository

    def jobs(self, run_id: str) -> list[dict]:
        return gh_json(self.cwd, "api", f"repos/{self.repository}/actions/runs/{run_id}/jobs?per_page=100").get("jobs", [])

    def logs(self, job_id: int) -> str:
        # Registro de un job ya terminado, aunque la ejecución siga en curso (este job). Los
        # registros llevan secuencias de terminal y gh exige permitirlos para volcarlos.
        return command(["gh", "api", "--allow-escape-sequences",
                        f"repos/{self.repository}/actions/jobs/{job_id}/logs"], self.cwd, 180)

    def pull_request(self, number: int) -> dict:
        return gh_json(self.cwd, "api", f"repos/{self.repository}/pulls/{number}")

    def publish(self, number: int, name: str, commit: str, path: Path) -> dict:
        return evidence.publish(self.cwd, number, name, commit, path, repository=self.repository)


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


def job_results(api: GitHub, run_id: str, current: str | None = None) -> tuple[list[dict], list[dict]]:
    """Filas de jobs y pasos con su conclusión y duración reales, y lo relativo a integración.

    `current` es el job que genera el informe: aún en ejecución, no puede describirse a sí mismo."""
    results, integration = [], []
    for job in api.jobs(run_id):
        conclusion = job.get("conclusion")
        name = str(job.get("name") or job.get("id"))
        if name == current:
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
    results, integration = job_results(api, run_id, env.get("CI_REPORT_JOB"))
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


def publish_if_current(data: dict, api: GitHub, output: Path) -> bool:
    """Publica solo si la PR sigue abierta con la misma cabecera y base que se probaron."""
    output.write_text(report.markdown(data), encoding="utf-8")
    number = data.get("pullRequest")
    if not number:
        return False
    current = api.pull_request(number)
    if (current.get("state") != "open" or (current.get("head") or {}).get("sha") != data["sha"]
            or (current.get("base") or {}).get("sha") != data["base"]["sha"]):
        raise Blocked("la PR se cerró o cambió su base o cabecera mientras se generaba el informe; "
                      "no se publica: la ejecución de la nueva cabecera publicará el suyo")
    api.publish(number, CI_ARTIFACT, data["sha"], output)
    return True


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", required=True, help="Ruta del informe Markdown")
    options = parser.parse_args(argv)
    env = dict(os.environ)
    output = Path(options.output)
    api = GitHub(Path.cwd(), env.get("GITHUB_REPOSITORY", ""))
    warnings, published = [], False
    try:
        published = publish_if_current(build(env, api), api, output)
    except Blocked as exc:
        warnings.append(f"No se pudo publicar {CI_ARTIFACT} en la PR: {exc}")
    except Exception as exc:  # La evidencia de CI nunca altera el resultado de las pruebas.
        warnings.append(f"No se pudo generar o publicar {CI_ARTIFACT}: error inesperado ({type(exc).__name__})")
    if not output.exists():
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(f"# Informe de verificación de CI\n\nNo se pudo generar.\n\n- {'\n- '.join(warnings)}\n",
                          encoding="utf-8")
    for warning in warnings:
        print(f"::warning::{annotation(warning)}")
    if env.get("GITHUB_OUTPUT"):
        with open(env["GITHUB_OUTPUT"], "a", encoding="utf-8") as handle:
            handle.write(f"published={'true' if published else 'false'}\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
