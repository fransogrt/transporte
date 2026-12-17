"""Fixed-command adapters and guards for Transportes Levante."""
from __future__ import annotations

import json
import os
import re
import subprocess
from pathlib import Path

OWNER = "fransogrt"
REPO = "transporte"
PERMANENT = {"develop", "release", "main"}
KINDS = {"feature", "fix", "refactor", "chore"}


class Blocked(Exception):
    def __init__(self, message: str, partial: bool = False):
        super().__init__(message)
        self.partial = partial


def run(argv: list[str], cwd: Path, timeout: int = 45) -> tuple[int, str]:
    """Exit code and stdout of an allowed executable. stderr can include credentials: never spread."""
    if not argv or argv[0] not in {"git", "gh", "gitleaks", "gh-pr-artifact"}:
        raise Blocked("Ejecutable no permitido")
    env = dict(os.environ, GIT_TERMINAL_PROMPT="0", GIT_PAGER="cat", GH_PROMPT_DISABLED="1")
    try:
        process = subprocess.run(argv, cwd=cwd, env=env, capture_output=True,
                                 text=True, timeout=timeout, check=False)
    except (OSError, subprocess.TimeoutExpired) as exc:
        raise Blocked(f"No se pudo ejecutar {argv[0]} ({type(exc).__name__})") from exc
    return process.returncode, process.stdout.rstrip()


def command(argv: list[str], cwd: Path, timeout: int = 45) -> str:
    code, output = run(argv, cwd, timeout)
    if code:
        # stderr can include credentials. Never include it in structured output.
        raise Blocked(f"{argv[0]} terminó con código {code}")
    return output


def http(cwd: Path, *args: str, timeout: int = 120) -> tuple[int, dict | None]:
    """`gh api --include`: HTTP status and JSON body, also on failure, to explain a rejection."""
    code, output = run(["gh", "api", "--include", *args], cwd, timeout)
    text = output.replace("\r\n", "\n")
    statuses = list(re.finditer(r"^HTTP/\S+\s+(\d{3})", text, re.M))
    if not statuses:
        raise Blocked(f"gh api no devolvió un estado HTTP verificable (código {code})")
    # Tras una redirección o un 1xx informativo, manda el último bloque de respuesta.
    _, separator, body = text[statuses[-1].end():].partition("\n\n")
    try:
        data = json.loads(body) if separator and body.strip() else None
    except json.JSONDecodeError:
        data = None
    return int(statuses[-1].group(1)), data


def git(root: Path, *args: str) -> str:
    return command(["git", *args], root)


def gh(root: Path, *args: str) -> str:
    return command(["gh", *args], root)


def gh_json(root: Path, *args: str):
    try:
        return json.loads(gh(root, *args))
    except json.JSONDecodeError as exc:
        raise Blocked("Respuesta JSON de GitHub inválida") from exc


def root(cwd: Path) -> Path:
    return Path(git(cwd, "rev-parse", "--show-toplevel")).resolve()


def verify_repo(cwd: Path) -> None:
    url = git(cwd, "remote", "get-url", "origin")
    match = re.fullmatch(r"(?:https://github\.com/|git@github\.com:)([^/]+)/([^/]+?)(?:\.git)?", url)
    if not match or match.groups() != (OWNER, REPO):
        raise Blocked("origin no es fransogrt/transporte")


def branch(cwd: Path) -> str:
    return git(cwd, "symbolic-ref", "--quiet", "--short", "HEAD")


def sha(cwd: Path) -> str:
    return git(cwd, "rev-parse", "HEAD")


def status(cwd: Path, ignored: bool = False) -> list[str]:
    flags = ["status", "--porcelain=v1", "--untracked-files=all"]
    if ignored:
        flags.append("--ignored")
    out = git(cwd, *flags)
    return out.splitlines() if out else []


def clean(cwd: Path) -> None:
    if status(cwd):
        raise Blocked("Worktree con cambios sin guardar")
    for marker in ("MERGE_HEAD", "CHERRY_PICK_HEAD"):
        try:
            git(cwd, "rev-parse", "-q", "--verify", marker)
        except Blocked:
            continue
        raise Blocked(f"Operación Git incompleta: {marker}")
    git_dir = Path(git(cwd, "rev-parse", "--git-dir"))
    if not git_dir.is_absolute():
        git_dir = cwd / git_dir
    if (git_dir / "rebase-merge").exists() or (git_dir / "rebase-apply").exists():
        raise Blocked("Rebase incompleto")


def issue_number(value: str | None) -> int:
    if not value or not value.isascii() or not value.isdigit() or int(value) < 1:
        raise Blocked("Número de issue inválido")
    return int(value)


def slug(value: str) -> str:
    result = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    if not result or len(result) > 48:
        raise Blocked("Slug inválido")
    return result


def work_branch(kind: str, title: str) -> str:
    if kind not in KINDS:
        raise Blocked("Tipo de rama inválido")
    name = f"{kind}/{slug(title)}"
    if not re.fullmatch(r"(?:feature|fix|refactor|chore)/[a-z0-9]+(?:-[a-z0-9]+)*", name):
        raise Blocked("Rama inválida")
    return name


def require_work_branch(name: str) -> None:
    if name in PERMANENT or not re.fullmatch(r"(?:feature|fix|refactor|chore)/[a-z0-9]+(?:-[a-z0-9]+)*", name):
        raise Blocked("Se requiere una rama de trabajo válida")


def remote_sha(cwd: Path, name: str) -> str:
    out = git(cwd, "ls-remote", "--heads", "origin", name)
    if not out:
        raise Blocked(f"Rama remota {name} ausente")
    return out.split()[0]


def prs(cwd: Path, head: str, base: str) -> list:
    data = gh_json(cwd, "pr", "list", "--repo", f"{OWNER}/{REPO}", "--head", head,
                   "--base", base, "--state", "open", "--json", "number,headRefOid,url")
    if not isinstance(data, list):
        raise Blocked("PR no verificables")
    return data


def project(cwd: Path) -> dict:
    data = gh_json(cwd, "project", "list", "--owner", OWNER, "--format", "json")
    candidates = data.get("projects", [])
    if len(candidates) != 1 or not isinstance(candidates[0].get("number"), int):
        raise Blocked("No hay un único Project verificable")
    return candidates[0]


def merge_gate(cwd: Path, number: int, expected_sha: str, base: str) -> dict:
    rules = gh_json(cwd, "api", f"repos/{OWNER}/{REPO}/rules/branches/{base}")
    if not isinstance(rules, list):
        raise Blocked("Rulesets de la rama no verificables")
    approvals = 0
    required_checks = set()
    for rule in rules:
        if rule.get("type") == "pull_request":
            count = rule.get("parameters", {}).get("required_approving_review_count")
            if not isinstance(count, int) or count < 0:
                raise Blocked("Número de aprobaciones no verificable")
            approvals = max(approvals, count)
        elif rule.get("type") == "required_status_checks":
            contexts = rule.get("parameters", {}).get("required_status_checks")
            if not isinstance(contexts, list):
                raise Blocked("Checks obligatorios no verificables")
            for check in contexts:
                context = check.get("context") if isinstance(check, dict) else None
                if not isinstance(context, str) or not context:
                    raise Blocked("Check obligatorio no verificable")
                required_checks.add(context)
    data = gh_json(cwd, "pr", "view", str(number), "--repo", f"{OWNER}/{REPO}",
                   "--json", "headRefOid,mergeStateStatus,reviewDecision,statusCheckRollup,isDraft,baseRefName")
    if data.get("headRefOid") != expected_sha or data.get("baseRefName") != base or data.get("isDraft"):
        raise Blocked("PR, base o SHA cambiados")
    if approvals and data.get("reviewDecision") != "APPROVED":
        raise Blocked("Faltan aprobaciones requeridas")
    if data.get("reviewDecision") == "CHANGES_REQUESTED" or data.get("mergeStateStatus") != "CLEAN":
        raise Blocked("GitHub no declara la PR lista")
    checks = data.get("statusCheckRollup")
    if not isinstance(checks, list):
        raise Blocked("Checks no verificables")
    observed = {}
    for item in checks:
        name = item.get("context") or item.get("name")
        state = item.get("state") or item.get("conclusion")
        if name in required_checks:
            observed[name] = state
    for name in required_checks:
        if observed.get(name) not in {"SUCCESS", "success"}:
            raise Blocked(f"Check obligatorio no superado: {name}")
    return data
