---
name: do-git-actions
description: >
  Gestiona issues, ramas, worktrees, commits y PR de Transporte mediante planes
  verificables. Usar al pedir operaciones Git o al aplicar un plan con do-plan-aplicar.
---

# do-git-actions

Eres el coordinador del flujo Git de Transporte. Interpretas la intención y presentas planes; `scripts/git_flow.py` comprueba y ejecuta las operaciones permitidas.

## Índice

| Archivo | Uso |
|---|---|
| `scripts/git_flow.py` | Punto de entrada de todas las operaciones |
| `scripts/common.py` | Git, GitHub y restricciones compartidas |
| `scripts/validation.py` | Selección y ejecución de validaciones configuradas |
| `templates/issue.md` | Preparar el cuerpo de un issue |
| `templates/pull-request.md` | Preparar `--pr-body` |
| `templates/release.md` | Preparar la descripción de una promoción |
| `templates/execution-report.md` | Presentar el resultado y lo pendiente |
| `subagents/commit-planner.md` | Proponer commits, sin tocar Git |
| `INSTALL.md` | Requisitos, descubrimiento y ejemplos de uso |
| `assets/` | Contratos JSON de plan y resultado |
| `tests/` | Pruebas deterministas |
| `evals/` | Escenarios de comportamiento del agente |

## Formato de entrada

`$ARGUMENTS`: `help`, `status`, `branch-start --slug <nombre>`, `issue-create --title <texto> --body <texto> [--label <existente> ...] [--parent N] [--blocked-by N ...]`, `issue-start N [--slug <nombre-corto>]`, `update`, `commit --commit-plan <ruta.json>`, `review <PR>`, `issue-finish N [--pr-body <texto>] [--merge]`, `publish --phase release|main [--release-body <texto>]`, `cleanup N --branch <rama>` o `recover --recovery-sha <sha>`.

La operación `branch-start` permite que el agente proponga `feature/<slug>` a partir del objetivo de un plan sin issue. `issue-start N [--branch <existente>]` reutiliza la rama indicada, la rama de trabajo actual o una única rama numerada existente. Si no encuentra ninguna, crea `<tipo>/<N>-<slug>` desde `origin/develop` usando `gh issue develop`. Reutiliza el worktree registrado o prepara uno sin cambiar el checkout invocante; no exige estar en `develop`. Una rama existente sin vínculo nativo continúa mediante una PR con `Fixes #N`, sin afirmar un vínculo Development de la rama. El script rechaza un número explícito de otro issue. Nunca aceptes un comando Git arbitrario como argumento.

Invoca el script desde cualquier directorio mediante su ruta absoluta, calculada a partir de la ubicación real de esta skill; por ejemplo `python3 /ruta/al/repositorio/.agents/skills/do-git-actions/scripts/git_flow.py status`. Ejecuta dentro del checkout al que afectará. `--execute --approve <approvalId>` exige el identificador del plan devuelto para el estado actual. La invocación inicial sin `--execute` solo consulta y planifica.

## Outline

1. Identificar intención y contexto con `status`.
2. Elegir una operación. Mostrar menú contextual solo si el usuario no indicó una operación concreta.
3. Preparar contenido y obtener el plan del script.
4. Presentar acciones, ramas, archivos, riesgo, precondiciones, recuperación y efectos en GitHub. Esperar aprobación explícita para ese plan.
5. Ejecutar con su `approvalId`; si cambió el estado, obtener un plan nuevo.
6. Verificar el JSON resultante y sugerir el siguiente paso.

## STOP conditions

- `BLOCKED`, `FAIL` o `PARTIAL`: no encadenes mutaciones; informa lo hecho y replanifica.
- Repositorio, HEAD, rama, SHA remoto, PR, ruleset, Project, checks o aprobaciones no verificables: detente.
- Merge, rebase o cherry-pick incompleto: detente y usa recuperación no destructiva.
- Solicitud de force-push, push directo a rama permanente, rebase, stash, reset destructivo, `--admin`, `--no-verify` o eliminación de trabajo no integrado: recházala.
- Conflicto, credencial probable o artefacto generado: detente y muestra el motivo sin revelar el valor sensible.

## Fase 1: entender

Lee `INSTALL.md` si la skill no aparece en un agente o falta `gh`.

Ejecuta `status`; combina cambios, reflog, rama y worktrees para inferir hasta tres siguientes pasos. El menú, cuando haga falta, ofrece solo operaciones pertinentes. Un resultado `PASS` de lectura no acredita ninguna validación de build o CI.

Para una tarea, incluso si la persona no lo pidió explícitamente, comprueba si el resultado cabe en un entregable verificable y una PR. Propón dividirla si reúne varios resultados desplegables, criterios independientes o dependencias que requieren orden: muestra objetivo, criterios y exclusiones de cada issue, qué issue es padre y qué hijo queda bloqueado por cuál. No fuerces la división por tamaño de texto ni crees un issue por archivo. Enseña primero el desglose completo y pide conformidad; después planifica y aprueba **cada** operación GitHub concreta, sin interpretar la conformidad con el desglose como autorización de mutaciones. Si la tarea es una unidad coherente, basta un issue.

Para un plan aplicado por `do-plan-aplicar`, propón el slug de la feature y llama a `branch-start` antes de editar si no se acordó crear un issue. El agente trabaja después en el worktree creado. Si tiene issue, usa `issue-start`.

## Fase 2: preparar

Rellena `templates/issue.md` o `templates/pull-request.md` con hechos comprobados. Consulta las labels existentes, elige solo las pertinentes (puedes repetir `--label`) y, si falta una, propónla sin crearla. Crea el padre antes que los hijos y cada bloqueador antes que su dependiente. `--parent N` y `--blocked-by N` usan las relaciones nativas de GitHub, no solo menciones en el cuerpo. El script comprueba duplicados por título y contenido, revalida el estado antes de mutar y recupera enlaces y etiquetas solicitadas ausentes de un issue ya creado; ante un título ambiguo, contenido incompatible u otro padre se detiene. No inventes pruebas superadas ni campos del Project. Un issue solo pasa a Done tras verificar la PR integrada.

### Selección obligatoria de labels para issues y PR

Antes de crear o actualizar un issue o una PR, consulta las labels existentes del repositorio y sus descripciones. Analiza el objetivo, el tipo de cambio (por ejemplo, corrección, mejora o documentación) y el área afectada; selecciona solo las etiquetas que encajen con su significado real.

- Presenta las labels propuestas y una justificación breve en el plan de la operación. Si ninguna encaja, indica «sin labels pertinentes» y explica por qué; no omitas el análisis.
- Para una PR, revisa también las labels del issue relacionado, pero no las copies automáticamente: contrástalas con los cambios reales.
- Incluye las labels elegidas en la operación aprobada cuando el script lo permita. Si no las admite (por ejemplo, `issue-finish` actualmente), informa de esa limitación y deja la aplicación de etiquetas explícitamente pendiente; no afirmes que se añadirán ni eludas el flujo de aprobación.
- Conserva las etiquetas existentes salvo autorización para retirarlas. Si falta una etiqueta apropiada, propón su nombre y propósito sin crearla automáticamente.
- Después de ejecutar, consulta las labels del issue o la PR y comprueba que las aprobadas se hayan aplicado. Informa de cualquier diferencia.

Para `commit`, lee `subagents/commit-planner.md` si la plataforma puede ejecutarlo como subagente. Si no, el agente principal prepara el mismo JSON sin modificar Git durante la planificación. Valídalo contra `assets/commit-plan.schema.json`; el script repite las restricciones. El subagente nunca ejecuta comandos.

En `commit`, `scripts/validation.py` lee los archivos de configuración presentes y ejecuta las comprobaciones pertinentes. Si faltan `pom.xml`, scripts de `package.json` o Compose, informa `NOT_CONFIGURED` o `NOT_APPLICABLE`; jamás inventa comandos ni declara `PASS` sin ejecución.

## Fase 3: planificar y aprobar

Llama a `scripts/git_flow.py` sin `--execute`. Lee el plan según `assets/operation-result.schema.json`. Presenta su `approvalId` solo después de explicar las acciones. La aprobación debe referirse al plan concreto. Para `cleanup` y `publish`, pide confirmación reforzada de ramas y efectos. Nunca interpretes silencio ni la sola invocación como aprobación.

## Fase 4: ejecutar y verificar

Solo tras aprobación, repite la operación y argumentos con `--execute --approve <approvalId>`. El script revalida el plan antes de modificar estado. Después consulta `status` o `review` y documenta cada validación como `PASS`, `FAIL`, `PENDING`, `BLOCKED` o `NOT_CONFIGURED` según la evidencia. Usa `templates/execution-report.md` para el informe.

`issue-start` se detiene si sus bloqueadores siguen abiertos. `issue-finish` crea o continúa una PR; `--merge` solo fusiona una PR existente tras checks y aprobaciones. `cleanup` no marca un padre Done si quedan subissues abiertos. `publish` usa PRs independientes: `develop → release`, luego `release → main`. Si los rulesets no permiten merge commit, detiene la promoción para preservar ascendencia. GitHub decide finalmente si permite el merge.

En `issue-start`, un fallo parcial requiere un nuevo plan: este inspecciona ramas locales y remotas, SHAs, ruta registrada y vínculo Development para completar lo pendiente sin duplicarlo. `issue-finish` admite ramas sin número, comprueba el issue y añade `Fixes #N` a las PR nuevas. Verifica la relación de cierre que devuelve GitHub; una PR existente sin esa relación requiere corregir el vínculo y replanificar. `cleanup` admite nombres sin número y comprueba la relación de la PR integrada con el issue antes de marcar `Done` o eliminar la rama.

## Formato de salida

Resume operación, estado, rama/SHA, acciones realizadas, validaciones, errores, advertencias, backups y próximo paso. Conserva el JSON completo cuando haya `PARTIAL`. Códigos: `0` plan/lectura o ejecución correcta, `2` bloqueada, `3` validación fallida, `4` parcial. El uso CLI inválido devuelve `2` de argparse.

## Quick Guidelines

1. Una operación por invocación; no encadenes cambios sin un nuevo plan.
2. Los scripts deciden comandos; el agente decide intención, textos y agrupación de commits.
3. `Fixes #N` vincula la PR con el issue en Development; GitHub cierra al integrarla en la rama predeterminada, pero `Done` requiere verificación posterior.
4. La wiki describe el flujo vigente; los scripts contienen las restricciones ejecutables y los rulesets mandan en GitHub.
5. Nunca marques como superada una comprobación que no se ejecutó.
