"""Recuentos reales de pruebas a partir de sus informes o de su salida. Nunca estima lo que no encuentra."""
from __future__ import annotations

import re
import xml.etree.ElementTree as ET
from pathlib import Path

from report import strip_ansi

SUREFIRE_LINE = re.compile(
    r"Tests run: (\d+), Failures: (\d+), Errors: (\d+), Skipped: (\d+), Time elapsed")
# Línea que imprime CI por cada clase de integración: `Clase: {'tests': N, 'skipped': N, ...}`.
INTEGRATION_LINE = re.compile(
    r"([\w.]+): \{'tests': (\d+), 'skipped': (\d+), 'failures': (\d+), 'errors': (\d+)\}")
# Dos espacios tras la etiqueta evitan confundir el resumen con «Tests run:» de Maven.
SUMMARY = {"tests": r"^.*?\bTests\s{2,}(.+?)\s*$", "files": r"^.*?\bTest Files\s{2,}(.+?)\s*$"}


def surefire_counts(directory: Path, since: float | None = None) -> dict | None:
    """Totales de los informes XML de Surefire y clases con pruebas omitidas; None si no hay informes.

    `since` descarta los informes anteriores a ese instante: no acreditan la ejecución actual."""
    reports = sorted(directory.glob("TEST-*.xml")) if directory.is_dir() else []
    if since is not None:
        reports = [report for report in reports if report.stat().st_mtime >= since - 1]
    if not reports:
        return None
    totals = {"tests": 0, "failures": 0, "errors": 0, "skipped": 0}
    omitted = []
    for report in reports:
        try:
            suite = ET.parse(report).getroot()
        except ET.ParseError:
            continue
        numbers = {}
        for key in totals:
            try:
                numbers[key] = max(0, int(suite.get(key, 0)))
            except (TypeError, ValueError):
                numbers[key] = 0
        for key in totals:
            totals[key] += numbers[key]
        if numbers["skipped"]:
            omitted.append({"class": str(suite.get("name") or report.stem).rsplit(".", 1)[-1],
                            "skipped": numbers["skipped"]})
    totals["omitted"] = omitted
    return totals


def maven_log_counts(text: str) -> dict | None:
    """Suma las líneas por clase del registro de Maven; None si no aparece ninguna."""
    totals = {"tests": 0, "failures": 0, "errors": 0, "skipped": 0}
    found = 0
    for match in SUREFIRE_LINE.finditer(strip_ansi(text)):
        found += 1
        for key, value in zip(totals, match.groups()):
            totals[key] += int(value)
    return totals if found else None


def vitest_counts(text: str) -> dict | None:
    """Resumen final de Vitest; None si la salida no lo contiene."""
    plain = strip_ansi(text)
    tests = re.search(SUMMARY["tests"], plain, re.M)
    if not tests:
        return None
    counts = {"tests": 0, "passed": 0, "failed": 0, "skipped": 0}
    for number, label in re.findall(r"(\d+)\s+(passed|failed|skipped|todo)", tests.group(1)):
        counts["skipped" if label == "todo" else label] += int(number)
    total = re.search(r"\((\d+)\)", tests.group(1))
    counts["tests"] = int(total.group(1)) if total else sum(counts[key] for key in ("passed", "failed", "skipped"))
    files = re.search(SUMMARY["files"], plain, re.M)
    if files:
        counts["files"] = sum(int(number) for number in
                              re.findall(r"(\d+)\s+(?:passed|failed|skipped)", files.group(1)))
    return counts


def integration_results(text: str) -> list[dict]:
    """Clases de integración con su recuento, tal como las imprime CI."""
    return [{"class": name.rsplit(".", 1)[-1], "tests": int(tests), "skipped": int(skipped),
             "failures": int(failures), "errors": int(errors)}
            for name, tests, skipped, failures, errors in INTEGRATION_LINE.findall(strip_ansi(text))]
