"""Run checks only when corresponding project configuration exists."""
from __future__ import annotations

import json
import importlib.util
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path


def run_check(name: str, argv: list[str], cwd: Path, timeout: int = 300) -> dict:
    env = dict(os.environ, CI="true", GIT_TERMINAL_PROMPT="0", npm_config_yes="false")
    try:
        completed = subprocess.run(argv, cwd=cwd, env=env, text=True, capture_output=True,
                                   timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired):
        return {"name": name, "status": "FAIL", "command": argv, "reason": "No se pudo ejecutar o agotó el tiempo"}
    return {"name": name, "status": "PASS" if completed.returncode == 0 else "FAIL",
            "command": argv, "exitCode": completed.returncode}


def check_frontmatter(root: Path, paths: list[str]) -> dict:
    for path in paths:
        file = root / path
        if not file.exists() or file.suffix != ".md" or not path.startswith("agents_wiki/"):
            continue
        if file.name == "index.md":
            continue
        try:
            text = file.read_text(encoding="utf-8")
        except OSError:
            return {"name": "okf-frontmatter", "status": "FAIL"}
        if not text.startswith("---\n"):
            return {"name": "okf-frontmatter", "status": "FAIL"}
        front = text.split("---", 2)[1]
        if not re.search(r"(?m)^type:\s*\S+", front) or not re.search(r"(?m)^description:\s*\S+", front):
            return {"name": "okf-frontmatter", "status": "FAIL"}
    return {"name": "okf-frontmatter", "status": "PASS"} if any(p.startswith("agents_wiki/") for p in paths) else {"name": "okf-frontmatter", "status": "NOT_APPLICABLE"}


def checks(root: Path, paths: list[str]) -> list[dict]:
    results = [check_frontmatter(root, paths)]
    backend = [p for p in paths if p.startswith("backend/")]
    if backend:
        pom = root / "backend/pom.xml"
        wrapper = root / "backend/mvnw"
        tool = "./mvnw" if wrapper.is_file() else "mvn" if shutil.which("mvn") else None
        results.append(run_check("maven-verify", [tool, "verify"], pom.parent, 600)
                       if pom.is_file() and tool else {"name": "maven-verify", "status": "PENDING" if pom.is_file() else "NOT_CONFIGURED"})
    else:
        results.append({"name": "maven-verify", "status": "NOT_APPLICABLE"})
    frontend = [p for p in paths if p.startswith("frontend/")]
    if frontend:
        package = root / "frontend/package.json"
        try:
            scripts = json.loads(package.read_text(encoding="utf-8")).get("scripts", {})
        except (OSError, ValueError):
            scripts = {}
        if not package.is_file():
            results.append({"name": "frontend", "status": "NOT_CONFIGURED"})
        elif not shutil.which("npm") or not (root / "frontend/node_modules").exists():
            results.append({"name": "frontend", "status": "PENDING", "reason": "npm o dependencias locales ausentes"})
        else:
            for name in ("lint", "test", "build", "test:api", "test:e2e"):
                if name in scripts:
                    results.append(run_check(f"npm:{name}", ["npm", "run", name], package.parent, 600))
                else:
                    results.append({"name": f"npm:{name}", "status": "NOT_CONFIGURED"})
    else:
        results.append({"name": "frontend", "status": "NOT_APPLICABLE"})
    if any(p.startswith(("infra/", "docker/")) or p.startswith("compose") for p in paths):
        compose = next((root / p for p in ("compose.yml", "compose.yaml", "docker-compose.yml") if (root / p).is_file()), None)
        results.append(run_check("docker-compose-config", ["docker", "compose", "-f", str(compose), "config", "--quiet"], root)
                       if compose and shutil.which("docker") else {"name": "docker-compose-config", "status": "PENDING" if compose else "NOT_CONFIGURED"})
    else:
        results.append({"name": "docker-compose-config", "status": "NOT_APPLICABLE"})
    if any(p.startswith(".agents/skills/do-git-actions/") for p in paths):
        tests = root / ".agents/skills/do-git-actions/tests"
        if importlib.util.find_spec("pytest") is not None:
            results.append(run_check("skill-tests", [sys.executable, "-m", "pytest", str(tests), "-q"], root))
        else:
            results.append(run_check("skill-tests", [sys.executable, "-m", "unittest", "discover", "-s", str(tests), "-q"], root))
    return results
