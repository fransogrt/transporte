# Instalación y uso

## Inicio de una tarea con el agente

Pedir al agente crear una rama o iniciar una tarea incluye crear o reutilizar su issue, seleccionar labels y ejecutar `issue-start` para preparar la rama vinculada y su worktree antes de editar. No hace falta pedir después la asociación. El agente conserva el número para publicar la PR; si el usuario pide expresamente trabajar sin issue, puede usar `branch-start`.

Esta coordinación pertenece a la skill: la CLI conserva operaciones separadas. Ejecutar `branch-start` directamente no crea una issue. Las ramas existentes se reutilizan sin recrearlas; si carecen de vínculo nativo, su PR se relaciona mediante `Fixes #N` tras aprobar la publicación.

La implementación única está en `.agents/skills/do-git-actions/`. Codex y OpenCode descubren esta ubicación. Claude Code usa el enlace `.claude/skills/do-git-actions` hacia la misma carpeta; el enlace debe conservarse al clonar el repositorio. Los archivos `subagents/` son prompts de la skill y no se registran como agentes nativos automáticamente.

Requisitos: Python 3, Git y GitHub CLI (`gh`) autenticada con acceso al repositorio. Para Projects se necesita permiso suficiente sobre el tablero real. Gitleaks se usa si está instalado; no se instala automáticamente. La extensión `github/gh-pr-artifact` solo hace falta para adjuntar capturas al informe de la PR: tampoco se instala automáticamente. Para ejecutar la suite con pytest, instala pytest por el procedimiento del proyecto; en este checkout también puede ejecutarse con `python3 -m unittest discover -s .agents/skills/do-git-actions/tests`.

Desde la raíz del checkout afectado:

```bash
python3 .agents/skills/do-git-actions/scripts/git_flow.py status
python3 .agents/skills/do-git-actions/scripts/git_flow.py branch-start --slug calculo-rutas
```

La segunda orden devuelve `PENDING` y un `approvalId`; no crea nada. Cada plan trae su clase de aprobación en `approval`: la clase `directa` (branch-start, issue-create, issue-start, update, commit, recover) se ejecuta enseguida con `--execute --approve ID_DEL_PLAN` sin esperar al usuario; la clase `explícita` (issue-finish: push y PR) y la `reforzada` (cleanup, publish, con backup) se presentan y esperan aprobación concreta de ese plan:

```bash
python3 .agents/skills/do-git-actions/scripts/git_flow.py branch-start --slug calculo-rutas --execute --approve ID_DEL_PLAN
```

Si cambió HEAD, el worktree o la información remota, la aprobación caduca y hay que planificar otra vez. Para `commit`, proporciona un JSON conforme a `assets/commit-plan.schema.json`. `issue-create` acepta varias `--label` (solo labels existentes), `--parent N` y varios `--blocked-by N`. Se planifica cada issue por separado; siendo la clase `directa`, el plan y su ejecución van seguidos sin ronda extra de permiso. Al reintentar después de un fallo parcial, reutiliza por título y contenido y completa las relaciones faltantes. Si hay más de 1000 issues o labels, se bloquea por falta de certeza. `issue-start N` crea o reutiliza una rama; usa `--slug` para una rama nueva si el título es demasiado largo. Necesita una versión de `gh` con soporte para `issue develop --worktree` y `issue create --parent/--blocked-by`. Para crear PR, `issue-finish N --pr-body "..."` requiere una descripción basada en hechos verificados. `issue-finish N --merge` solo fusiona una PR ya existente y aprobada. `publish --phase release --release-body "..."` y `publish --phase main --release-body "..."` son operaciones separadas. Un error parcial devuelve código 4 y conserva lo realizado para replanificar sin repetirlo.

### Evidencia de verificación de la PR

`commit` conserva los resultados de sus comprobaciones en `<git-common-dir>/transporte/verificacion/`, fuera de los archivos versionados y durante 30 días. Los informes y capturas de una rama caducan igual cuando lleva 30 días sin publicarse; la caducidad solo mira la carpeta `informes` de ese almacén. Solo los asocia al SHA final del plan cuando el árbol queda limpio: con cambios locales ajenos, o a mitad de un plan de varios commits, la ejecución no corresponde al contenido de HEAD y no se reutiliza.

Al abrir o actualizar la PR, `issue-finish` calcula el alcance completo de la PR frente a `develop`, reutiliza los resultados anteriores de los grupos de rutas que no cambiaron (nunca los fallidos: se repiten) y ejecuta los demás. Lo hace después del push y de crear o actualizar la PR, y después publica el artefacto Markdown `informe-verificacion`, asociado al SHA publicado y comprobado (`PUT /repos/{owner}/{repo}/pulls/{n}/artifacts/{name}`). El plan lo detalla en `verification` y `artifact`. Son comprobaciones informativas: no condicionan la publicación ni la fusión. Un fallo al comprobar o al publicar es una advertencia (`warnings`, validación `artefacto-informe`) y no impide publicar la PR; si no se ejecutó ninguna comprobación y no hay capturas, no se publica el artefacto (`NOT_APPLICABLE`, o `BLOCKED` con el motivo si no se pudo determinar el alcance de la PR).

Capturas de un cambio visual, siempre guardadas fuera del repositorio:

- `--captura-antes <ruta>` y `--captura-despues <ruta>` (repetibles) admiten imágenes PNG, JPG, GIF o WebP de como máximo 10 MB y 50 en total; se emparejan por orden en el informe. La extensión se detecta e invoca como `gh pr-artifact`, que es como la deja `gh extension install`. La skill las copia junto al informe y las adjunta con la extensión `github/gh-pr-artifact`, que nunca instala sola: pide permiso antes de ejecutar `gh extension install github/gh-pr-artifact`, una autorización distinta de la de publicar.
- Sin la extensión, el informe se publica por la API REST, que no admite adjuntos, y se avisa de que las capturas no van adjuntas.
- `--sin-capturas "<motivo>"` deja escrito en el informe por qué no hay capturas.

El informe oculta credenciales y rutas personales antes de conservarse o publicarse, y no se publica si queda algo que no se pudo ocultar. Un campo de credencial se oculta siempre, también si su valor es corto o numérico; los recuentos de pruebas van en campos que no nombran una credencial y se conservan.

En CI, `.github/workflows/ci.yml` separa la generación de la publicación de `informe-verificacion-ci`. El job `ci-informe` ejecuta `python3 .agents/skills/do-git-actions/scripts/ci_report.py --output <fichero.md>` con un token de solo lectura (`permissions: contents: read, actions: read`), porque el generador es código de la PR: escribe el Markdown ocultando credenciales y lo deja siempre como artefacto descargable de la ejecución. El job `ci-publicacion` es el único con `pull-requests: write`; no comprueba el repositorio, así que no ejecuta código de la PR: descarga ese artefacto fuera del directorio de trabajo y lo publica con un paso fijo que corre en modo aislado (`python3 -I`), para que no pueda importar código plantado en el artefacto. Ese paso toma el número de PR y los SHA de cabecera y base del evento, comprueba que la PR sigue abierta con esa cabecera y esa base y llama a la API con el Markdown como dato, asociado a la cabecera probada; solo emite avisos de texto fijo y rechaza informes de más de 1 MiB, que quedan como artefacto descargable. Su única acción, `actions/download-artifact`, va fijada por commit y se actualiza a mano, junto con la prueba que lo comprueba. Ambos jobs toleran el fallo en cada paso, cada uno con su tiempo máximo y sin que su suma alcance la del job, y un fallo de la evidencia emite `::warning::` sin alterar nunca el resultado de las pruebas. El artefacto se sustituye en cada re-ejecución y una ejecución cancelada no genera ni publica informe. En push a `develop` no hay PR y solo se conserva el Markdown. Los recuentos se leen del registro de cada job terminado y exigen `gh` 2.97 o posterior en el runner (`--allow-escape-sequences`); si no están disponibles, el informe se publica sin ellos.

### Etiquetas de PR

`issue-finish N --label bug --label documentation` aplica labels existentes a una PR nueva o existente. El plan valida el catálogo, registra las labels actuales y calcula las faltantes. Al crear usa `--label`; al actualizar usa `--add-label`, sin retirar las existentes. Comprueba el conjunto final antes de cualquier merge. Si falla después del push o de modificar la PR, devuelve `PARTIAL`: replanificar completa las etiquetas pendientes sin duplicar la PR.

### Reutilizar una rama

`issue-start N --branch feature/existente` selecciona una rama local o remota existente. Sin `--branch`, selecciona la rama de trabajo actual; desde una rama permanente busca la única rama del issue vinculada en Development antes de crear otra. Si hay varias, solicita selección explícita. Reutiliza la ruta del worktree registrado, incluso fuera de la ubicación convencional. Bloquea un destino sucio u ocupado. Las ramas nuevas se llaman `<tipo>/<slug>`, sin número de issue: la asociación con el issue la acredita el vínculo Development o el `Fixes #N` de la PR.

La creación inicial usa `gh issue develop`; la recuperación de una rama ya creada no repite esa creación. Si la rama no tiene vínculo nativo, lo informa y propone `issue-finish N --pr-body "..."`: el vínculo se establece en la PR mediante `Fixes #N`. `issue-finish` admite nombres sin número; rechaza un número explícito distinto. Las PR existentes deben tener una relación de cierre verificable con el issue. `cleanup` también verifica esa relación.

La API consultada expone `createLinkedBranch`, y `gh issue develop` crea una rama o reutiliza una ya vinculada; este flujo no presume que pueda adjuntar una rama remota no vinculada. Referencia: [ramas para issues](https://docs.github.com/en/issues/tracking-your-work-with-issues/using-issues/creating-a-branch-for-an-issue).

La CLI no ofrece comandos arbitrarios ni modifica configuraciones globales. Las operaciones remotas se detienen si `gh` no puede verificar el estado o los permisos.
