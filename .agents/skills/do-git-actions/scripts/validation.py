"""Run checks only when corresponding project configuration exists."""
from __future__ import annotations

import json
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import time
from pathlib import Path

import counts
from report import redact, strip_ansi

# Grupos de comprobaciones. `selected` decide cuáles activa una lista de rutas y
# GROUP_PATHS recoge las rutas de las que depende el resultado de cada grupo:
# si no cambian, un resultado anterior sigue describiendo el árbol actual.
GROUPS = ("wiki-frontmatter", "maven-verify", "frontend", "docker-compose-config", "skill-tests")
GROUP_PATHS = {
    "wiki-frontmatter": ("agents_wiki",),
    "maven-verify": ("back",),
    "frontend": ("web",),
    "docker-compose-config": ("infra", "docker", "compose*"),
    "skill-tests": (".agents/skills/do-git-actions",),
}
# Estados que describen el árbol comprobado con independencia del entorno. Un
# fallo no se reutiliza: al volver a publicar se repite para dar cuenta nueva.
REUSABLE = ("PASS", "NOT_CONFIGURED")
EXECUTED = ("PASS", "FAIL")
ERROR_LINE = re.compile(
    r"(?i)(\berror\b|\bexception\b|\bfailed?\b|\bfailure\b|\bassert|\bexpected\b|\bcaused by\b|\bcould not\b|\bcannot\b)")


def failure_excerpt(output: str, relevant: int = 12, tail: int = 5) -> list[str]:
    """Extracto acotado del diagnóstico: líneas relevantes y cola, nunca el registro completo."""
    lines = [line.rstrip()[:300] for line in strip_ansi(output).splitlines() if line.strip()]
    picked = [line for line in lines if ERROR_LINE.search(line)][:relevant]
    picked += [line for line in lines[-tail:] if line not in picked]
    return [redact(line) for line in picked]


def run_check(name: str, argv: list[str], cwd: Path, timeout: int = 300) -> dict:
    env = dict(os.environ, CI="true", GIT_TERMINAL_PROMPT="0", npm_config_yes="false")
    started = time.monotonic()
    try:
        completed = subprocess.run(argv, cwd=cwd, env=env, text=True, capture_output=True,
                                   timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired):
        return {"name": name, "status": "FAIL", "command": argv, "reason": "No se pudo ejecutar o agotó el tiempo",
                "durationSeconds": round(time.monotonic() - started, 1)}
    result = {"name": name, "status": "PASS" if completed.returncode == 0 else "FAIL",
              "command": argv, "exitCode": completed.returncode,
              "durationSeconds": round(time.monotonic() - started, 1)}
    output = (completed.stdout or "") + (completed.stderr or "")
    summary = counts.vitest_counts(output) if name == "npm:test" else None
    if summary:
        result["counts"] = summary
    if completed.returncode:
        result["excerpt"] = failure_excerpt(output)
    return result


def check_frontmatter(root: Path, paths: list[str]) -> dict:
    for path in paths:
        file = root / path
        if not file.exists() or file.suffix != ".md" or not path.startswith("agents_wiki/"):
            continue
        try:
            text = file.read_text(encoding="utf-8")
        except OSError:
            return {"name": "wiki-frontmatter", "status": "FAIL"}
        if path == "agents_wiki/index.md":
            if text.startswith("---\n"):
                return {"name": "wiki-frontmatter", "status": "FAIL"}
            continue
        match = re.match(r"\A---\n(.*?)\n---\n(?:\n|# )", text, re.S)
        if not match:
            return {"name": "wiki-frontmatter", "status": "FAIL"}
        lines = match.group(1).splitlines()
        if len(lines) != 1 or not lines[0].startswith("description: "):
            return {"name": "wiki-frontmatter", "status": "FAIL"}
        value = lines[0].removeprefix("description: ").strip()
        # A single scalar is the only YAML form allowed here. Quote values
        # containing YAML syntax rather than accepting a mapping or comment.
        if not value or (not value.startswith(("'", '"')) and
                         (re.search(r":\s|(?:^|\s)#", value) or value[0] in "-?:,[]{}#&*!|>'\"%@`")):
            return {"name": "wiki-frontmatter", "status": "FAIL"}
        if value.startswith(("'", '"')) and (len(value) < 2 or value[-1] != value[0]):
            return {"name": "wiki-frontmatter", "status": "FAIL"}
        if value.startswith('"'):
            try:
                if not isinstance(json.loads(value), str):
                    return {"name": "wiki-frontmatter", "status": "FAIL"}
            except json.JSONDecodeError:
                return {"name": "wiki-frontmatter", "status": "FAIL"}
        elif value.startswith("'") and "'" in value[1:-1].replace("''", ""):
            return {"name": "wiki-frontmatter", "status": "FAIL"}
    return {"name": "wiki-frontmatter", "status": "PASS"} if any(p.startswith("agents_wiki/") for p in paths) else {"name": "wiki-frontmatter", "status": "NOT_APPLICABLE"}


def selected(paths: list[str]) -> dict[str, bool]:
    """Grupos que activan esas rutas: único criterio de selección por archivos."""
    return {
        "wiki-frontmatter": any(p.startswith("agents_wiki/") for p in paths),
        "maven-verify": any(p.startswith("back/") for p in paths),
        "frontend": any(p.startswith("web/") for p in paths),
        "docker-compose-config": any(p.startswith(("infra/", "docker/")) or p.startswith("compose") for p in paths),
        "skill-tests": any(p.startswith(".agents/skills/do-git-actions/") for p in paths),
    }


def group_of(name: str) -> str:
    return "frontend" if name == "frontend" or name.startswith("npm:") else name


def maven_check(root: Path) -> dict:
    pom = root / "back/pom.xml"
    wrapper = root / "back/mvnw"
    tool = "./mvnw" if wrapper.is_file() else "mvn" if shutil.which("mvn") else None
    if not pom.is_file():
        return {"name": "maven-verify", "status": "NOT_CONFIGURED"}
    if not tool:
        return {"name": "maven-verify", "status": "PENDING"}
    started = time.time()
    result = run_check("maven-verify", [tool, "verify"], pom.parent, 600)
    # Solo informes escritos por esta ejecución: uno anterior no acredita nada.
    summary = counts.surefire_counts(pom.parent / "target/surefire-reports", since=started)
    if summary:
        result["counts"] = summary
    return result


def frontend_checks(root: Path) -> list[dict]:
    package = root / "web/package.json"
    try:
        scripts = json.loads(package.read_text(encoding="utf-8")).get("scripts", {})
    except (OSError, ValueError):
        scripts = {}
    if not package.is_file():
        return [{"name": "frontend", "status": "NOT_CONFIGURED"}]
    if not shutil.which("npm") or not (root / "web/node_modules").exists():
        return [{"name": "frontend", "status": "PENDING", "reason": "npm o dependencias locales ausentes"}]
    results = []
    for name in ("lint", "test", "build", "test:api", "test:e2e"):
        if name in scripts:
            results.append(run_check(f"npm:{name}", ["npm", "run", name], package.parent, 600))
        else:
            results.append({"name": f"npm:{name}", "status": "NOT_CONFIGURED"})
    return results


def compose_check(root: Path) -> dict:
    compose = next((root / p for p in ("compose.yml", "compose.yaml", "docker-compose.yml") if (root / p).is_file()), None)
    if not compose:
        return {"name": "docker-compose-config", "status": "NOT_CONFIGURED"}
    if not shutil.which("docker"):
        return {"name": "docker-compose-config", "status": "PENDING"}
    return run_check("docker-compose-config", ["docker", "compose", "-f", str(compose), "config", "--quiet"], root)


def skill_check(root: Path) -> dict:
    tests = root / ".agents/skills/do-git-actions/tests"
    if importlib.util.find_spec("pytest") is not None:
        return run_check("skill-tests", [sys.executable, "-m", "pytest", str(tests), "-q"], root)
    return run_check("skill-tests", [sys.executable, "-m", "unittest", "discover", "-s", str(tests), "-q"], root)


def checks(root: Path, paths: list[str], only: set[str] | None = None) -> list[dict]:
    """Grupos que activan esas rutas; `only` los limita a los indicados."""
    chosen = set(GROUPS if only is None else only)
    on = selected(paths)
    results = []
    if "wiki-frontmatter" in chosen:
        results.append(check_frontmatter(root, paths))
    if "maven-verify" in chosen:
        results.append(maven_check(root) if on["maven-verify"]
                       else {"name": "maven-verify", "status": "NOT_APPLICABLE"})
    if "frontend" in chosen:
        results.extend(frontend_checks(root) if on["frontend"]
                       else [{"name": "frontend", "status": "NOT_APPLICABLE"}])
    if "docker-compose-config" in chosen:
        results.append(compose_check(root) if on["docker-compose-config"]
                       else {"name": "docker-compose-config", "status": "NOT_APPLICABLE"})
    if "skill-tests" in chosen and on["skill-tests"]:
        results.append(skill_check(root))
    return results
