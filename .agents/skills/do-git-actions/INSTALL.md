# Instalación y uso

La implementación única está en `.agents/skills/do-git-actions/`. Codex y OpenCode descubren esta ubicación. Claude Code usa el enlace `.claude/skills/do-git-actions` hacia la misma carpeta; el enlace debe conservarse al clonar el repositorio. Los archivos `subagents/` son prompts de la skill y no se registran como agentes nativos automáticamente.

Requisitos: Python 3, Git y GitHub CLI (`gh`) autenticada con acceso al repositorio. Para Projects se necesita permiso suficiente sobre el tablero real. Gitleaks se usa si está instalado; no se instala automáticamente. Para ejecutar la suite con pytest, instala pytest por el procedimiento del proyecto; en este checkout también puede ejecutarse con `python3 -m unittest discover -s .agents/skills/do-git-actions/tests`.

Desde la raíz del checkout afectado:

```bash
python3 .agents/skills/do-git-actions/scripts/git_flow.py status
python3 .agents/skills/do-git-actions/scripts/git_flow.py branch-start --slug calculo-rutas
```

La segunda orden devuelve `PENDING` y un `approvalId`; no crea nada. Después de revisar y aprobar ese plan concreto:

```bash
python3 .agents/skills/do-git-actions/scripts/git_flow.py branch-start --slug calculo-rutas --execute --approve ID_DEL_PLAN
```

Si cambió HEAD, el worktree o la información remota, la aprobación caduca y hay que planificar otra vez. Para `commit`, proporciona un JSON conforme a `assets/commit-plan.schema.json`. `issue-create` acepta varias `--label` (solo labels existentes), `--parent N` y varios `--blocked-by N`. Se planifica cada issue por separado, con aprobación concreta antes de crearlo; al reintentar después de un fallo parcial, reutiliza por título y contenido y completa las relaciones faltantes. Si hay más de 1000 issues o labels, se bloquea por falta de certeza. `issue-start N` crea una rama vinculada en Development con `gh issue develop`; usa `--slug` si el título es demasiado largo. Necesita una versión de `gh` con soporte para `issue develop --worktree` y `issue create --parent/--blocked-by`. Para crear PR, `issue-finish N --pr-body "..."` requiere una descripción basada en hechos verificados y una rama con el número del issue. `issue-finish N --merge` solo fusiona una PR ya existente y aprobada. `publish --phase release --release-body "..."` y `publish --phase main --release-body "..."` son operaciones separadas. Un error parcial devuelve código 4 y conserva lo realizado para replanificar sin repetirlo.

La CLI no ofrece comandos arbitrarios ni modifica configuraciones globales. Las operaciones remotas se detienen si `gh` no puede verificar el estado o los permisos.
