"""Evidencia de verificación: registros locales, reutilización, capturas y publicación del informe."""
from __future__ import annotations

import json
import shutil
import tempfile
import time
from pathlib import Path
from urllib.parse import quote

import report
from common import OWNER, REPO, Blocked, branch, git, http, run, sha, status
from validation import GROUPS, GROUP_PATHS, REUSABLE, checks, group_of, selected

ARTIFACT = "informe-verificacion"
CI_ARTIFACT = "informe-verificacion-ci"
EXTENSION = "gh-pr-artifact"        # nombre de la extensión oficial (`github/gh-pr-artifact`)
EXTENSION_COMMAND = "pr-artifact"   # su subcomando de gh: `gh pr-artifact …`
IMAGE_SUFFIXES = (".png", ".jpg", ".jpeg", ".gif", ".webp")
MAX_CAPTURE_BYTES = 10 * 1024 * 1024
MAX_CAPTURES = 50  # límite de adjuntos de la extensión gh-pr-artifact
RECORD_DAYS = 30
LOCAL_ORIGIN = "agente (máquina de quien desarrolla)"


def repository_url(*parts: str) -> str:
    return "/".join(("https://github.com", OWNER, REPO, *parts))


def store(cwd: Path) -> Path:
    """Carpeta de evidencia: dentro de .git, fuera de los archivos versionados."""
    common_dir = Path(git(cwd, "rev-parse", "--git-common-dir"))
    return (common_dir if common_dir.is_absolute() else cwd / common_dir) / "transporte" / "verificacion"


def report_path(cwd: Path, name: str) -> Path:
    return store(cwd) / "informes" / name.replace("/", "-") / f"{ARTIFACT}.md"


def write_report(path: Path, text: str, prune: Path | None = None) -> Path:
    """Escribe el informe. Solo con `prune` —la carpeta `informes` del almacén— caduca los de otras ramas."""
    if path.parent.is_symlink() or path.is_symlink():
        raise OSError("El informe o su carpeta es un enlace a otra carpeta")
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(path.name + ".tmp")
    temporary.unlink(missing_ok=True)  # nunca se escribe a través de un enlace plantado
    temporary.write_text(text, encoding="utf-8")
    temporary.replace(path)
    if prune is not None:
        expire_reports(prune, keep=path.parent)
    return path


def expire_reports(folder: Path, keep: Path) -> None:
    """Borra los informes de otras ramas que llevan RECORD_DAYS sin renovarse. Nunca sale de `folder`."""
    deadline = time.time() - RECORD_DAYS * 86400
    try:
        others = list(folder.iterdir())
    except OSError:
        return
    for other in others:
        try:
            # Sin seguir enlaces: un enlace colgante o ajeno no se toca ni interrumpe la caducidad.
            if other == keep or other.is_symlink() or not other.is_dir():
                continue
            # Manda la fecha del informe: la carpeta también cambia al añadir capturas.
            written = other / f"{ARTIFACT}.md"
            age = (written if written.is_file() else other).stat().st_mtime
            if age < deadline:
                shutil.rmtree(other, ignore_errors=True)
        except OSError:
            continue


# --- Registros de commit y de publicación -----------------------------------

def record_path(cwd: Path, commit: str) -> Path:
    return store(cwd) / "commits" / f"{commit}.json"


def save_record(cwd: Path, record: dict) -> None:
    path = record_path(cwd, record["sha"])
    temporary = path.with_name(path.name + ".tmp")
    try:
        path.parent.mkdir(parents=True, exist_ok=True)
        temporary.unlink(missing_ok=True)  # nunca se escribe a través de un enlace plantado
        temporary.write_text(json.dumps(record, ensure_ascii=False, indent=1, sort_keys=True) + "\n", encoding="utf-8")
        temporary.replace(path)
        # Los registros caducan: solo sirven mientras su commit sigue en una rama de trabajo.
        deadline = time.time() - RECORD_DAYS * 86400
        for old in path.parent.glob("*.json"):
            if old != path and old.stat().st_mtime < deadline:
                old.unlink()
    except OSError as exc:
        try:
            temporary.unlink(missing_ok=True)
        except OSError:
            pass
        raise Blocked("No se pudieron conservar los resultados de las comprobaciones") from exc


def load_record(cwd: Path, commit: str) -> dict | None:
    try:
        record = json.loads(record_path(cwd, commit).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None
    if (not isinstance(record, dict) or record.get("version") != 1 or record.get("sha") != commit
            or not isinstance(record.get("results"), list)):
        return None
    return record


def clean_record(cwd: Path, origin: str, paths: list[str], results: list[dict]) -> dict | None:
    """Registra los resultados asociados a HEAD solo si el árbol comprobado es el de HEAD.

    Con cambios locales ajenos, o a mitad de un plan de varios commits, la ejecución
    no corresponde al contenido de HEAD y no se le atribuye."""
    if status(cwd):
        return None
    record = {"version": 1, "origin": origin, "recordedAt": report.now(), "sha": sha(cwd),
              "branch": branch(cwd), "paths": sorted(paths),
              "results": [{key: value for key, value in item.items() if not key.startswith("reused")}
                          for item in results]}
    save_record(cwd, record)
    return record


# --- Alcance de la PR y reutilización ---------------------------------------

def pr_scope(cwd: Path) -> dict:
    """SHA, base y rutas que cambia la PR completa frente a develop."""
    base = git(cwd, "merge-base", "HEAD", "origin/develop")
    paths = git(cwd, "diff", "--name-only", "--no-renames", base, "HEAD").splitlines()
    return {"sha": sha(cwd), "branch": branch(cwd), "base": base, "paths": sorted(set(paths))}


def unchanged(cwd: Path, commit: str, paths: tuple[str, ...]) -> bool:
    try:
        git(cwd, "diff", "--quiet", commit, "HEAD", "--", *paths)
        return True
    except Blocked:
        return False


def accredited(record: dict, group: str) -> list[dict] | None:
    """Resultados de un grupo que describen el árbol comprobado, o None."""
    results = [item for item in record["results"] if isinstance(item, dict) and group_of(str(item.get("name"))) == group]
    if not results or not all(item.get("status") in REUSABLE for item in results):
        return None
    return None if all(item["status"] == "NOT_APPLICABLE" for item in results) else results


def reusable(cwd: Path, scope: dict) -> dict[str, dict]:
    """Grupo → registro más reciente cuyas rutas no cambiaron hasta HEAD."""
    found = {}
    commits = git(cwd, "rev-list", "--reverse", f"{scope['base']}..HEAD").splitlines()
    for commit in commits:
        record = load_record(cwd, commit)
        if not record:
            continue
        for group in GROUPS:
            results = accredited(record, group)
            if results and unchanged(cwd, commit, GROUP_PATHS[group]):
                found[group] = {"sha": commit, "recordedAt": record.get("recordedAt"),
                                "origin": record.get("origin"), "results": results}
    return found


def verification_plan(cwd: Path, remote: str | None = None) -> dict:
    """Qué se reutiliza y qué se ejecutaría al publicar. Determinista: forma parte del plan."""
    try:
        scope = pr_scope(cwd)
    except Blocked:
        return {"error": "No se pudo determinar el alcance de la PR frente a origin/develop; ejecuta update"}
    reuse = reusable(cwd, scope)
    on = selected(scope["paths"])
    local = git(cwd, "rev-parse", "origin/develop")
    return {"sha": scope["sha"], "base": scope["base"], "scopeFiles": len(scope["paths"]),
            "reuse": [{"group": group, "sha": entry["sha"], "recordedAt": entry["recordedAt"]}
                      for group, entry in sorted(reuse.items())],
            "run": [group for group in GROUPS if on[group] and group not in reuse],
            "staleBase": bool(remote and local != remote)}


def verify(cwd: Path, scope: dict) -> list[dict]:
    """Resultados de la PR completa: reutiliza lo acreditado para este estado y ejecuta el resto."""
    reuse = reusable(cwd, scope)
    fresh = checks(cwd, scope["paths"], only=set(GROUPS) - set(reuse))
    results = []
    for group in GROUPS:
        entry = reuse.get(group)
        if entry:
            results.extend(dict(item, reusedFrom=entry["sha"], reusedOrigin=entry["origin"],
                                reusedAt=entry["recordedAt"]) for item in entry["results"])
        else:
            results.extend(item for item in fresh if group_of(item["name"]) == group)
    try:
        clean_record(cwd, "issue-finish", scope["paths"], results)
    except Blocked:
        pass  # Conservar el registro es una optimización: no impide publicar el informe.
    return results


# --- Capturas ----------------------------------------------------------------

def requested_captures(args) -> dict[str, list[Path]]:
    """Rutas de capturas solicitadas con --captura-antes y --captura-despues."""
    captures = {}
    for label, values in (("antes", getattr(args, "captura_antes", None)),
                          ("despues", getattr(args, "captura_despues", None))):
        paths = []
        for value in values or []:
            path = Path(value).expanduser()
            if not path.is_absolute():
                path = Path.cwd() / path
            try:
                size = path.stat().st_size if path.is_file() else 0
            except OSError:
                size = 0
            if path.suffix.lower() not in IMAGE_SUFFIXES or not 0 < size <= MAX_CAPTURE_BYTES:
                raise Blocked(f"Captura de {label} ausente o inválida (imagen de como máximo 10 MB): {value}")
            paths.append(path.resolve())
        captures[label] = paths
    if sum(len(paths) for paths in captures.values()) > MAX_CAPTURES:
        raise Blocked(f"Como máximo {MAX_CAPTURES} capturas entre antes y después")
    return captures


def keep_captures(cwd: Path, name: str, captures: dict[str, list[Path]]) -> list[str]:
    """Copia las capturas junto al informe, fuera de Git, y devuelve sus nombres."""
    if not any(captures.values()):
        return []
    branch_folder = report_path(cwd, name).parent
    folder = branch_folder / "capturas"
    # Sin enlaces de por medio: un enlace plantado no dirigiría el borrado ni la copia fuera del almacén.
    if (folder.is_symlink() or branch_folder.is_symlink()
            or not folder.resolve().is_relative_to(branch_folder.parent.resolve())):
        raise Blocked("La carpeta de capturas es un enlace a otra carpeta: no se copian capturas")
    shutil.rmtree(folder, ignore_errors=True)
    kept = []
    for label, paths in captures.items():
        for index, path in enumerate(paths, 1):
            target = folder / f"{label}-{index}{path.suffix.lower()}"
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(path, target)
            kept.append(target.name)
    return kept


# --- Informe local y publicación --------------------------------------------

def extension_installed(cwd: Path) -> bool:
    """Comprueba la extensión tal y como se usa, `gh pr-artifact`: `gh extension install` la deja
    disponible para gh aunque su binario no esté en el PATH. Sin ella, gh responde «unknown
    command» y termina con error, sin acceder a la red."""
    try:
        return run(["gh", EXTENSION_COMMAND, "--help"], cwd)[0] == 0
    except Blocked:
        return False

def local_report(cwd: Path, number: int, issue: int | None, scope: dict | None, results: list[dict],
                 captures: dict[str, list[str]], attachments: bool, missing: str | None, notes: list[str]) -> dict:
    commit = sha(cwd)
    name = branch(cwd)
    links = {"ejecuciones de Actions de la rama": f"{repository_url('actions')}?query=branch%3A{quote(name, safe='')}",
             "comprobaciones de la PR": repository_url("pull", str(number), "checks")}
    if scope:
        shown = ", ".join(f"`{path}`" for path in scope["paths"][:10])
        more = f" y {len(scope['paths']) - 10} más" if len(scope["paths"]) > 10 else ""
        scope_text = f"{len(scope['paths'])} archivos frente a `develop`, con las comprobaciones seleccionadas por rutas: {shown}{more}"
    else:
        scope_text = "no determinado"
    return {"origin": LOCAL_ORIGIN, "generatedAt": report.now(), "repository": f"{OWNER}/{REPO}", "branch": name,
            "sha": commit, "base": {"ref": "develop", "sha": scope["base"]} if scope else None,
            "issue": issue, "pullRequest": number, "scopeText": scope_text, "results": results,
            "captures": captures, "attachments": attachments, "capturesMissing": missing,
            "notes": notes, "links": links}


def publish(cwd: Path, number: int, name: str, commit: str, path: Path, attachments=(),
            repository: str | None = None) -> dict:
    """Crea o actualiza el artefacto: con la extensión y adjuntos, o por la API REST.

    El mensaje de cada fallo dice qué ocurrió (estado HTTP o causa) sin volcar
    stderr, donde irían las credenciales."""
    repository = repository or f"{OWNER}/{REPO}"
    text = report.redact(path.read_text(encoding="utf-8"))
    if report.leaked(text):
        raise Blocked("no se publicó: el informe contiene posibles credenciales que no se pudieron ocultar")
    path.write_text(text, encoding="utf-8")
    if attachments:
        argv = ["gh", EXTENSION_COMMAND, "publish", str(number), "--repo", repository, "--name", name,
                "--body-file", str(path), "--commit", commit]
        for attachment in attachments:
            argv.extend(["--attach", str(attachment)])
        code, output = run(argv, cwd, 120)
        # Salida tabulada de la extensión: estado, número, nombre, origen y motivo.
        fields = output.split("\t") + [""] * 5
        status, artifact, reason = fields[0], fields[1], report.redact(fields[4])[:160]
        # Estados de éxito documentados; con `reason` no vacío o código distinto de cero no hay
        # confirmación de una publicación completa (p. ej. un adjunto falló).
        if status in {"created", "updated", "restored"} and not reason and code == 0:
            return {"name": name, "number": artifact, "mode": "extensión", "attachments": len(attachments)}
        if status in {"created", "updated"}:
            raise Blocked(f"se guardó (nº {artifact}) pero algún adjunto falló: {reason or 'código ' + str(code)}")
        raise Blocked(f"no se publicó: la extensión terminó con código {code}" + (f" ({reason})" if reason else ""))
    status, data = http(cwd, "--method", "PUT", f"repos/{repository}/pulls/{number}/artifacts/{name}",
                        "-f", "type=generic", "-f", f"commit_oid={commit}", "-F", f"body=@{path}")
    if status not in (200, 201):
        hint = {403: "falta permiso de escritura sobre la PR", 404: "la PR no existe o la vista previa de artefactos no "
                "está disponible para esta credencial", 422: "GitHub rechazó el contenido",
                429: "GitHub limitó temporalmente la escritura; reinténtalo más tarde"}.get(status, "error de GitHub")
        detail = report.redact(str(data.get("message")))[:160] if isinstance(data, dict) and data.get("message") else ""
        raise Blocked(f"no se publicó (HTTP {status}: {hint})" + (f". {detail}" if detail else ""))
    if not isinstance(data, dict) or data.get("commit_oid") != commit or data.get("name") != name:
        raise Blocked("no se confirmó en GitHub asociado al SHA comprobado")
    return {"name": name, "number": data.get("number"), "mode": "REST", "attachments": 0}


def publish_verification(cwd: Path, args, number: int, issue: int | None, head: str | None,
                         actions: list[str], validations: list[dict], warnings: list[str]) -> None:
    """Comprueba lo que falte y publica el informe. La evidencia es informativa: ningún fallo impide publicar la PR."""
    entry = {"name": "artefacto-informe", "status": "FAIL"}
    try:
        outcome = verification(cwd, args, number, issue, head)
    except Blocked as exc:
        warnings.append(f"Artefacto {ARTIFACT} {exc}")
        validations.append(dict(entry, reason=str(exc)))
        return
    except Exception as exc:  # Un error interno de la evidencia no debe frenar la PR ya publicada.
        warnings.append(f"Artefacto {ARTIFACT} no se publicó: error inesperado ({type(exc).__name__})")
        validations.append(dict(entry, reason=type(exc).__name__))
        return
    actions.extend(outcome["actions"])
    validations.extend(outcome["validations"])
    warnings.extend(outcome["warnings"])


def verification(cwd: Path, args, number: int, issue: int | None, head: str | None) -> dict:
    outcome = {"actions": [], "validations": [], "warnings": []}
    entry = {"name": "artefacto-informe", "status": "FAIL"}
    notes, results, scope, cause = [], [], None, None
    try:
        scope = pr_scope(cwd)
        results = verify(cwd, scope)
    except Blocked as exc:
        cause = str(exc)
        notes.append(f"No se ejecutó ninguna comprobación: {exc}. Ejecuta `update` para disponer de `origin/develop`.")
    not_run = [item["name"] for item in results if item["status"] in ("PENDING", "BLOCKED")]
    failed = [item["name"] for item in results if item["status"] == "FAIL"]
    if failed:
        outcome["warnings"].append("Comprobaciones fallidas al publicar; no bloquean la PR: " + ", ".join(failed))
    if not_run:
        outcome["warnings"].append("Comprobaciones sin ejecutar; no acreditan ningún resultado: " + ", ".join(not_run))
    if any(item.get("reusedFrom") for item in results):
        notes.append("Los resultados reutilizados proceden de una comprobación anterior de un árbol idéntico en las "
                     "rutas de cada comprobación; la procedencia se indica en su fila.")
    notes.append("Comprobación local de quien desarrolla: no sustituye a CI, que publica por separado "
                 f"`{CI_ARTIFACT}` con el resultado real de sus jobs.")
    captures = requested_captures(args)
    name = branch(cwd)
    try:
        kept = keep_captures(cwd, name, captures)
    except OSError:
        kept = []
        outcome["warnings"].append("Las capturas no se pudieron copiar junto al informe: se publica sin ellas")
    names = {label: [entry for entry in kept if entry.startswith(f"{label}-")] for label in captures}
    if not report.has_evidence(results, names):
        if cause:
            outcome["validations"].append(dict(entry, status="BLOCKED",
                                               reason=f"no se ejecutaron comprobaciones: {cause}"))
        else:
            outcome["validations"].append(dict(entry, status="NOT_APPLICABLE",
                                               reason="sin comprobaciones ejecutadas ni capturas"))
        return outcome
    commit = sha(cwd)
    attached = [report_path(cwd, name).parent / "capturas" / entry for entry in kept]
    if kept and not extension_installed(cwd):
        outcome["warnings"].append(f"Hay {len(kept)} capturas y no está instalada la extensión {EXTENSION}: "
                                   "el informe se publica por REST sin adjuntos. Instalarla exige autorización "
                                   "expresa de la persona usuaria y es distinta del permiso para publicar")
        attached = []
        notes.append("Capturas disponibles solo en la máquina de quien desarrolla: sin la extensión "
                     f"`github/{EXTENSION}` la API REST no admite adjuntos.")
    text = report.redact(report.markdown(local_report(cwd, number, issue, scope, results, names, bool(attached),
                                                      getattr(args, "sin_capturas", None), notes)))
    if report.leaked(text):
        raise Blocked("no se generó: el informe contiene posibles credenciales que no se pudieron ocultar")
    try:
        destination = report_path(cwd, name)
        path = write_report(destination, text, prune=destination.parent.parent)
    except OSError:  # Sin almacén disponible, el informe se genera en una carpeta temporal, sin tocar nada más.
        path = write_report(Path(tempfile.mkdtemp(prefix="transporte-informe-")) / f"{ARTIFACT}.md", text)
        outcome["warnings"].append("El informe no se pudo conservar junto al repositorio: se generó en una carpeta temporal")
    outcome["actions"].append(f"informe {ARTIFACT} generado en {report.display(path)}")
    if head != commit:
        outcome["warnings"].append(f"No se publica {ARTIFACT}: la PR apunta a otro SHA distinto del comprobado ({commit[:12]})")
        outcome["validations"].append(dict(entry, status="BLOCKED", reason="SHA de la PR distinto del comprobado"))
        return outcome
    try:
        published = publish(cwd, number, ARTIFACT, commit, path, attached)
    except Blocked as exc:  # El informe ya está generado: se conserva la ruta antes de avisar del fallo.
        outcome["warnings"].append(f"Artefacto {ARTIFACT} {exc}")
        outcome["validations"].append(dict(entry, reason=str(exc)))
        return outcome
    outcome["actions"].append(f"artefacto {ARTIFACT} publicado ({published['mode']}, nº {published['number']}) "
                              f"asociado al SHA {commit[:12]}")
    outcome["validations"].append(dict(entry, status="PASS", mode=published["mode"], attachments=published["attachments"]))
    return outcome


def plan_publication(cwd: Path, args, data: dict) -> None:
    """Añade al plan de issue-finish qué se reutiliza, qué se ejecuta y cómo se publica el artefacto."""
    verification_info = verification_plan(cwd, data.get("remoteSha"))
    if "error" in verification_info:
        data["warnings"].append(verification_info["error"])
    if verification_info.get("staleBase"):
        data["warnings"].append("origin/develop local difiere del remoto: repite `update` antes de publicar")
    captures = requested_captures(args)
    total = sum(len(paths) for paths in captures.values())
    attachments = bool(total) and extension_installed(cwd)
    head = data["sha"]
    data.update(verification=verification_info,
                artifact={"name": ARTIFACT, "captures": {label: len(paths) for label, paths in captures.items()},
                          "attachments": attachments, "mode": "extensión" if attachments else "REST"})
    data["githubEffects"].append(f"Publica o actualiza el artefacto de PR {ARTIFACT} asociado al SHA {head[:12]} "
                                 "si hay comprobaciones ejecutadas o capturas")
    data["commands"].append(f"gh {EXTENSION_COMMAND} publish <PR> --name {ARTIFACT} --attach <capturas>" if attachments
                            else f"gh api --method PUT repos/{OWNER}/{REPO}/pulls/<PR>/artifacts/{ARTIFACT}")
    if verification_info.get("run"):
        data["commands"].append("ejecuta antes de publicar el artefacto: " + ", ".join(verification_info["run"]))
    if total and not attachments:
        data["warnings"].append(f"Hay {total} capturas y no está instalada la extensión {EXTENSION}: se publicará por "
                                "REST sin adjuntos. Instalarla (`gh extension install github/gh-pr-artifact`) exige "
                                "autorización expresa de la persona usuaria y es distinta del permiso para publicar")
