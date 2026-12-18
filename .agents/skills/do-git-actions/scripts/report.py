"""Informe Markdown de verificación: ocultación de secretos y formato. Sin E/S."""
from __future__ import annotations

import os
import re
import shlex
from collections import Counter
from datetime import datetime, timezone

STATUSES = ("PASS", "FAIL", "PENDING", "BLOCKED", "NOT_CONFIGURED", "NOT_APPLICABLE")
EXECUTED = ("PASS", "FAIL")
HIDDEN = "[oculto]"
ANSI = re.compile(r"\x1b\[[0-9;?]*[ -/]*[@-~]")
SECRET_PATTERNS = (
    re.compile(r"\bgh[pousr]_[A-Za-z0-9]{16,}\b"),
    re.compile(r"\bgithub_pat_[A-Za-z0-9_]{16,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b"),
    re.compile(r"\bsk-[A-Za-z0-9_-]{16,}\b"),
    re.compile(r"\bxox[baprs]-[A-Za-z0-9-]{8,}\b"),
)
PRIVATE_KEY = re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----.*?-----END [A-Z ]*PRIVATE KEY-----", re.S)
# Palabras que nombran una credencial. Con separador (`DB_PASSWORD`, `client-secret`) o sin
# prefijo valen en cualquier caso; pegadas solo ante mayúscula (`authToken`, `PGPASSWORD`), para
# no tocar `bypass=` o `compass=`. Una variable, un marcador o un valor ya oculto no lo son.
_WORDS = r"passphrase|password|passwd|pwd|pass|contrase[nñ]a|secret|token|api[_-]?key|credentials?"
_GLUED = "|".join("(?-i:" + word[0].upper() + ")(?i:" + word[1:] + ")" for word in _WORDS.split("|"))
KEYS = "((?:[a-z0-9]+[_-])*(?:" + _WORDS + ")|(?:[a-z0-9]+)?(?:" + _GLUED + "))"
QUOTED_OR_HIDDEN = r"""(\[oculto\]|\$\{[^}]*\}|"[^"\n]{1,4000}"|'[^'\n]{1,4000}'|"""
# `password=...`, `"password": "..."`, `DB_PASSWORD=...`, `-Dpassword=...`.
ASSIGNMENT = re.compile(
    r"""(?i)((?<!\w)(?:-D|--)?""" + KEYS + r"""["']?\s*[:=]\s*)"""
    + QUOTED_OR_HIDDEN + r"""[^\s"',;)]+)""")
# `--password valor`, `-db-password valor`: opción y valor separados por un espacio, sea corto o numérico.
OPTION = re.compile(
    r"""(?i)((?<!\w)--?""" + KEYS + r"""\s+)"""
    + QUOTED_OR_HIDDEN + r"""[^\s"']+)""")
# `Authorization: Bearer ...`: el valor entre comillas, o hasta coma, llave o fin de línea.
AUTHORIZATION = re.compile(r"""(?i)((?<!\w)(?:[a-z0-9]+[_-])*authorization["']?\s*[:=]\s*)("[^"\n]*"|'[^'\n]*'|[^\n,}]+)""")
# `esquema://usuario:contraseña@servidor` (el usuario puede ir vacío), con o sin subprotocolo.
URL_CREDENTIAL = re.compile(
    r"""(?i)([a-z][a-z0-9+.-]*(?::[a-z][a-z0-9+.-]*)?://[^/\s:@]*:)(\[[^\]]*\]|\$\{[^}]*\}|[^@\s/]+)@""")
# Órdenes habituales con la credencial pegada a una opción: (patrón, grupo que se oculta).
# `-p` distingue mayúsculas: `-P` es el puerto de MySQL y el aviso de contraseña de sshpass.
CLI_SECRETS = (
    # `curl -u usuario:clave`, `curl -uusuario:clave`, `curl --user usuario:clave`.
    (re.compile(r"""(?i:\bcurl\b)[^\n]*?\s(?:--user|-u)\s*([^\s:]*):([^\s]+)"""), 2),
    # `mysql -pclave`, `mysqldump -pclave`.
    (re.compile(r"""(?i:\b(?:mysql|mysqldump|mysqladmin)\b)[^\n|]*?\s-p(?=[^\s-])([^\s]+)"""), 1),
    # `sshpass -p clave`, `sshpass -pclave`.
    (re.compile(r"""(?i:\bsshpass\b)[^\n|]*?\s-p(?:\s+)?(?=[^\s-])([^\s]+)"""), 1),
)
# Patrones de dos grupos: el primero se conserva y el segundo es el valor.
TWO_GROUP = ((URL_CREDENTIAL, 2), (AUTHORIZATION, 2), *CLI_SECRETS)
SCHEME_TOKEN = re.compile(
    r"""(?i)\b(bearer|basic)\s+(?=[A-Za-z0-9._~+/=-]{16,})(?=[A-Za-z0-9._~+/=-]*[0-9._~+/=-])[A-Za-z0-9._~+/=-]+""")
PLACEHOLDER = re.compile(r"\$\{[^}]*\}|\$[A-Za-z_][A-Za-z0-9_]*|<[^>]*>|\*+|[xX]{3,}|\.{3,}", re.I)
# `*_PASS`, `*_PASSWORD`…, pero no `*_ASKPASS`.
SENSITIVE_ENV = re.compile(r"(?i)((?<!ASK)PASS|SECRET|TOKEN|API_?KEY|CREDENTIAL|PRIVATE_?KEY)")
# Cualquier carpeta personal revela un nombre de usuario local.
HOME_PATH = re.compile(r"(?:/home|/Users)/[^/\s\"']+")
NOT_RUN = {
    "PENDING": "no se pudo ejecutar en este entorno",
    "BLOCKED": "no se pudo ejecutar en este entorno",
    "NOT_CONFIGURED": "el proyecto no la configura",
    "NOT_APPLICABLE": "la selección por rutas no la activa",
}
COUNT_LABELS = (("tests", "pruebas"), ("passed", "superadas"), ("failures", "fallos"), ("failed", "fallidas"),
                ("errors", "errores"), ("skipped", "omitidas"), ("files", "archivos de prueba"))


def now() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def strip_ansi(text: str) -> str:
    return ANSI.sub("", text)


def display(path) -> str:
    """Ruta para mostrar sin revelar la carpeta personal."""
    return HOME_PATH.sub("~", str(path))


def redact(text: str, env: dict[str, str] | None = None) -> str:
    """Oculta credenciales y la ruta personal de quien ejecuta antes de conservar o publicar texto."""
    env = os.environ if env is None else env
    text = strip_ansi(str(text))
    for key, value in env.items():
        if len(value) >= 4 and SENSITIVE_ENV.search(key):
            text = text.replace(value, HIDDEN)
    text = HOME_PATH.sub("~", text)
    text = PRIVATE_KEY.sub("[clave privada oculta]", text)
    for pattern in SECRET_PATTERNS:
        text = pattern.sub(HIDDEN, text)
    text = SCHEME_TOKEN.sub(lambda match: f"{match.group(1)} {HIDDEN}", text)
    for pattern, index in TWO_GROUP:
        text = pattern.sub(lambda match: mask(match, index), text)
    return OPTION.sub(mask, ASSIGNMENT.sub(mask, text))


def is_placeholder(value: str) -> bool:
    if value == HIDDEN:
        return True
    if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
        value = value[1:-1]
    return not value or bool(PLACEHOLDER.fullmatch(value))


def mask(match: re.Match, index: int | None = None) -> str:
    """La coincidencia con el grupo `index` oculto, salvo variable, marcador o valor ya oculto.

    Sin excepciones por el aspecto del valor: un campo de credencial se oculta aunque sea
    corto o numérico. Los recuentos de pruebas van en campos que no nombran una credencial."""
    index = match.lastindex if index is None else index
    if is_placeholder(match.group(index)):
        return match.group(0)
    start, end = match.span(index)
    return match.group(0)[:start - match.start()] + HIDDEN + match.group(0)[end - match.start():]


def leaked(text: str, env: dict[str, str] | None = None) -> bool:
    """True si, aun redactado, queda algún posible secreto: entonces el texto no se publica."""
    clean = redact(text, env)
    exposed = [mask(match, index) != match.group(0)
               for pattern, index in ((ASSIGNMENT, None), (OPTION, None), *TWO_GROUP)
               for match in pattern.finditer(clean)]
    return bool(PRIVATE_KEY.search(clean) or SCHEME_TOKEN.search(clean)
                or any(pattern.search(clean) for pattern in SECRET_PATTERNS) or any(exposed))


def tally(results: list[dict]) -> dict[str, int]:
    # Un paso (CI) es detalle de su job: no infla el recuento de comprobaciones.
    counts = Counter(item.get("status") for item in results if item.get("kind") != "step")
    return {status: counts.get(status, 0) for status in STATUSES}


def verdict(results: list[dict]) -> str:
    """Lectura global que no presenta como superado lo que no se ejecutó."""
    statuses = {item.get("status") for item in results}
    if "FAIL" in statuses:
        return "con comprobaciones fallidas"
    if statuses & {"PENDING", "BLOCKED"}:
        return "incompleta, hay comprobaciones sin ejecutar"
    if statuses & set(EXECUTED):
        return "todas las comprobaciones ejecutadas superadas"
    return "sin comprobaciones ejecutadas"


def has_evidence(results: list[dict], captures: dict) -> bool:
    executed = any(item.get("status") in EXECUTED for item in results)
    return executed or bool(captures.get("antes") or captures.get("despues"))


def cell(value: object) -> str:
    text = str(value if value is not None else "").replace("|", "\\|").replace("\n", " ").strip()
    return text or "—"


def duration(seconds: object) -> str:
    if not isinstance(seconds, (int, float)):
        return "—"
    seconds = int(seconds)
    return f"{seconds} s" if seconds < 60 else f"{seconds // 60} m {seconds % 60:02d} s"


def command_text(item: dict) -> str:
    argv = item.get("command")
    if argv:
        return "`" + shlex.join(argv).replace("`", "'").replace("|", "\\|") + "`"
    return cell(item.get("description"))


def counts_text(counts: dict | None) -> str:
    if not counts:
        return "no disponibles"
    return ", ".join(f"{counts[key]} {label}" for key, label in COUNT_LABELS if isinstance(counts.get(key), int))


def source_text(item: dict) -> str:
    if item.get("source"):
        return cell(item["source"])
    if item.get("reusedFrom"):
        when = str(item.get("reusedAt") or "").removesuffix("Z").replace("T", " ")
        origin = {"commit": "commit", "issue-finish": "publicación anterior"}.get(item.get("reusedOrigin"),
                                                                                     item.get("reusedOrigin"))
        return f"reutilizada de `{item['reusedFrom'][:12]}` ({origin}, {when} UTC)"
    return "ejecutada ahora" if item.get("status") in EXECUTED or item.get("reason") else "—"


def markdown(data: dict) -> str:
    """Genera el informe a partir de un estado de evidencia ya resuelto (sin consultas ni ejecuciones)."""
    results = data.get("results", [])
    captures = data.get("captures")
    counts = tally(results)
    sha = data.get("sha") or ""
    repository = data.get("repository") or ""
    lines = [f"# Informe de verificación · `{data.get('branch') or '—'}` @ `{sha[:12] or '—'}`", ""]
    lines.append(f"**Origen:** {data.get('origin') or '—'} · **Generado:** {data.get('generatedAt') or '—'} · "
                 f"**Resultado global:** {verdict(results)}.")
    lines += ["", f"- **SHA comprobado:** [`{sha}`](https://github.com/{repository}/commit/{sha})"
              if sha and repository else f"- **SHA comprobado:** `{sha}`"]
    base = data.get("base") or {}
    if base.get("ref"):
        lines.append(f"- **Base:** `{base['ref']}` en `{str(base.get('sha') or '')[:12] or '—'}`.")
    if data.get("testedState"):
        lines.append(f"- **Estado probado:** {data['testedState']}")
    if data.get("scopeText"):
        lines.append(f"- **Alcance:** {data['scopeText']}")
    references = []
    if data.get("issue"):
        references.append(f"issue #{data['issue']}")
    if data.get("pullRequest"):
        references.append(f"PR #{data['pullRequest']}")
    if references:
        lines.append(f"- **Relacionado con:** {' · '.join(references)}.")
    lines += ["", "## Resumen", "", "| " + " | ".join(STATUSES) + " |", "|" + "---|" * len(STATUSES),
              "| " + " | ".join(str(counts[status]) for status in STATUSES) + " |"]
    lines += ["", "Solo `PASS` y `FAIL` indican una comprobación ejecutada; los demás estados no acreditan ningún resultado.",
              ""]
    if results:
        lines += ["## Comprobaciones", "", "| Comprobación | Estado | Comando o paso | Duración | Procedencia |", "|---|---|---|---|---|"]
        for item in results:
            lines.append(f"| `{cell(item.get('name'))}` | {cell(item.get('status'))} | {command_text(item)} | "
                         f"{duration(item.get('durationSeconds'))} | {cell(source_text(item))} |")
        lines.append("")
    counted = [item for item in results if item.get("counts")]
    if counted:
        lines += ["### Recuentos", ""]
        for item in counted:
            lines.append(f"- `{item['name']}`: {counts_text(item['counts'])}.")
            for omitted in item["counts"].get("omitted") or []:
                lines.append(f"  - Omitidas en `{omitted['class']}`: {omitted['skipped']}.")
        lines.append("")
    pending = [item for item in results if item.get("status") in NOT_RUN]
    if pending:
        lines += ["### Sin ejecutar", ""]
        for item in pending:
            reason = item.get("reason") or NOT_RUN[item["status"]]
            lines.append(f"- `{item['name']}` — {item['status']}: {cell(reason)}.")
        lines.append("")
    integration = data.get("integration") or []
    if integration:
        lines += ["### Integración", ""]
        for item in integration:
            if item.get("class"):
                lines.append(f"- `{item['class']}`: {item['tests']} pruebas, {item['failures']} fallos, "
                             f"{item['errors']} errores, {item['skipped']} omitidas.")
            else:
                lines.append(f"- Paso «{cell(item.get('step'))}»: {item.get('status')}.")
        lines.append("")
    failed = [item for item in results if item.get("status") == "FAIL"]
    if failed:
        lines += ["### Fallos", ""]
        for item in failed:
            code = f", código de salida {item['exitCode']}" if item.get("exitCode") is not None else ""
            link = f" · [registro]({item['url']})" if item.get("url") else ""
            reason = f": {cell(item['reason'])}" if item.get("reason") else ""
            lines += [f"#### `{item['name']}` — FAIL{code}{link}{reason}", ""]
            if item.get("excerpt"):
                lines += ["```text", *item["excerpt"], "```", ""]
        if not any(item.get("excerpt") for item in failed):
            lines += ["El diagnóstico de cada fallo está en el registro enlazado.", ""]
    if captures is not None:
        lines += ["## Capturas", ""]
        lines += capture_lines(captures, data.get("attachments"), data.get("capturesMissing"))
    if data.get("notes"):
        lines += ["## Procedencia y límites", ""]
        lines += [f"- {note}" for note in data["notes"]]
        lines.append("")
    links = data.get("links") or {}
    if links:
        lines += ["## Enlaces", "", " · ".join(f"[{label}]({url})" for label, url in links.items()), ""]
    return "\n".join(lines).rstrip() + "\n"


def capture_lines(captures: dict, attachments: bool | None, missing: str | None) -> list[str]:
    """Una pantalla por bloque: su captura de antes y la de después, emparejadas por orden."""
    available = {label: captures.get(label) or [] for label in ("antes", "despues")}
    if not any(available.values()):
        return [f"Sin capturas: {cell(missing)}." if missing else "Sin capturas: el cambio no aportó evidencia visual.", ""]
    lines = []
    titles = (("antes", "Antes"), ("despues", "Después"))
    for index in range(1, max(len(names) for names in available.values()) + 1):
        pairs = [(title, available[label][index - 1]) for label, title in titles if index <= len(available[label])]
        if len(pairs) == 2:
            lines += [f"### Pantalla {index}", ""]
        for title, name in pairs:
            if attachments:
                lines += [f"**{title}**", "", f"![{title} {index}](./capturas/{name})", ""]
            else:
                lines += [f"- {title} {index}: `{name}`"]
    if not attachments:
        lines += ["", "Capturas disponibles en la máquina de quien desarrolla y no adjuntas: "
                      "falta la extensión `github/gh-pr-artifact`.", ""]
    return lines
