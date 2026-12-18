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
| `scripts/evidence.py` | Registros de comprobaciones, reutilización, capturas y publicación del informe |
| `scripts/report.py` | Formato Markdown del informe y ocultación de secretos |
| `scripts/counts.py` | Recuentos reales a partir de los informes de las pruebas |
| `scripts/ci_report.py` | Generador del informe de CI; lo publica un job aparte del workflow |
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

`$ARGUMENTS`: `help`, `status`, `branch-start --slug <nombre>`, `issue-create --title <texto> --body <texto> [--label <existente> ...] [--parent N] [--blocked-by N ...]`, `issue-start N [--slug <nombre-corto>]`, `update`, `commit --commit-plan <ruta.json>`, `review <PR>`, `issue-finish N [--pr-body <texto>] [--captura-antes <ruta>] [--captura-despues <ruta>] [--sin-capturas <motivo>] [--merge]`, `publish --phase release|main [--release-body <texto>]`, `cleanup N --branch <rama>` o `recover --recovery-sha <sha>`.

La operación `branch-start` permite que el agente proponga `feature/<slug>` solo cuando el usuario pide expresamente trabajar sin issue. `issue-start N [--branch <existente>]` reutiliza la rama indicada, la rama de trabajo actual o la única rama vinculada al issue en Development (listada por `gh issue develop --list`). Si no encuentra ninguna, crea `<tipo>/<slug>` desde `develop` usando `gh issue develop`, que la deja vinculada en Development; los nombres de rama nunca llevan el número del issue. Reutiliza el worktree registrado o prepara uno sin cambiar el checkout invocante; no exige estar en `develop`. Una rama existente sin vínculo nativo continúa mediante una PR con `Fixes #N`, sin afirmar un vínculo Development de la rama. Nunca aceptes un comando Git arbitrario como argumento.

Invoca el script desde cualquier directorio mediante su ruta absoluta, calculada a partir de la ubicación real de esta skill; por ejemplo `python3 /ruta/al/repositorio/.agents/skills/do-git-actions/scripts/git_flow.py status`. Ejecuta dentro del checkout al que afectará. `--execute --approve <approvalId>` exige el identificador del plan devuelto para el estado actual. La invocación inicial sin `--execute` solo consulta y planifica.

## Outline

1. Identificar intención y contexto con `status`.
2. Elegir una operación. Mostrar menú contextual solo si el usuario no indicó una operación concreta.
3. Preparar contenido y obtener el plan del script.
4. Consultar la clase de aprobación del plan (`approval`): `directa` se ejecuta sin esperar; `explícita` y `reforzada` se presentan y esperan aprobación.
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

Para una tarea, incluso si la persona no lo pidió explícitamente, comprueba si el resultado cabe en un entregable verificable y una PR. Propón dividirla si reúne varios resultados desplegables, criterios independientes o dependencias que requieren orden: muestra objetivo, criterios y exclusiones de cada issue, qué issue es padre y qué hijo queda bloqueado por cuál. No fuerces la división por tamaño de texto ni crees un issue por archivo. Enseña primero el desglose completo y pide conformidad; esa conformidad autoriza las operaciones de clase `directa` (crear issues, iniciar su rama y worktree, commitear). Las de clase `explícita` (issue-finish: push y PR) y `reforzada` (cleanup, publish) siguen necesitando su aprobación propia presentada como plan. Si la tarea es una unidad coherente, basta un issue.

### Sincronizar la rama de trabajo

Antes de editar al iniciar o retomar una tarea, ejecuta la operación
`update` en el worktree de la rama de trabajo. Repítela justo antes de
`issue-finish`, también al actualizar una PR abierta. Requiere un worktree
limpio. Si hay cambios pendientes, identifica a qué trabajo pertenecen y
presérvalos antes de sincronizar. El script consulta el remoto e integra
`origin/develop` mediante merge. Si la rama ya contiene esos commits,
la operación termina sin crear un commit. Ante un conflicto, resuélvelo en
la rama de trabajo y verifica la integración antes de editar o publicar.
Si se incorporan cambios antes del push, repite las comprobaciones afectadas.

### Issue y rama vinculada por defecto

Cuando el usuario pida iniciar una tarea o crear una rama de trabajo, incluye automáticamente la preparación de su issue y la asociación de la rama. No esperes a que pida por separado «crea una issue» o «vincula la rama».

1. Identifica el entregable y busca una issue existente que corresponda a él, empezando por la mencionada en la conversación. Reutilízala cuando el alcance coincida. Si hay varias candidatas ambiguas, consulta al usuario; no crees una duplicada ni reutilices una cerrada sin resolver su estado.
2. Si no existe, prepara título, contexto, criterios de aceptación y exclusiones a partir de la tarea, analiza las labels pertinentes y ejecuta `issue-create`. Para una tarea coherente ya autorizada, comunica brevemente el contenido y continúa con la aprobación `directa`; no pidas otra confirmación solo por la creación del issue. Si hace falta dividir el alcance o aclararlo, aplica primero el desglose de esta fase.
3. Ejecuta `issue-start N` con un slug descriptivo: crea la rama desde `develop` mediante `gh issue develop`, vinculada nativamente en Development, y prepara su worktree. Hazlo antes de editar. El nombre no lleva el número de issue.
4. Comprueba el vínculo devuelto y conserva el número de issue en el contexto de la tarea para `issue-finish`. No vuelvas a pedirlo si ya lo conoces.

Si la rama ya existe, usa `issue-start N --branch <rama>` para reutilizarla sin renombrar ni recrear recursos. Si no tiene vínculo nativo, informa de esa limitación: `issue-finish N` relacionará la PR con `Fixes #N`, pero no convierte un comentario o la mera reutilización en vínculo nativo de rama.

Una petición explícita de trabajar sin issue, de crear solo el issue o de usar una rama concreta prevalece sobre este comportamiento por defecto. `branch-start` queda como excepción para una rama sin issue solicitada explícitamente. Las ramas permanentes nunca se usan para editar ni commitear una tarea.

Para un plan aplicado por `do-plan-aplicar`, reutiliza su issue o crea uno para el entregable autorizado y usa `issue-start` antes de editar. Solo usa `branch-start` si el usuario ha pedido expresamente trabajar sin issue. El agente trabaja después en el worktree creado.

Al cerrar `do-plan`, busca o crea la issue que corresponda al plan
especificado y ejecuta `issue-start` para preparar la rama y el worktree
antes de guardar el plan. La planificación no inicia la implementación ni
autoriza commits o PR. Si el usuario añade información o cambios manuales
después de una entrega, revisa el diff actual en la rama y coordina la
actualización de la wiki pertinente antes del siguiente commit o PR.

## Fase 2: preparar

Rellena `templates/issue.md` o `templates/pull-request.md` con hechos comprobados. Consulta las labels existentes, elige solo las pertinentes (puedes repetir `--label`) y, si falta una, propónla sin crearla. Crea el padre antes que los hijos y cada bloqueador antes que su dependiente. `--parent N` y `--blocked-by N` usan las relaciones nativas de GitHub, no solo menciones en el cuerpo. El script comprueba duplicados por título y contenido, revalida el estado antes de mutar y recupera enlaces y etiquetas solicitadas ausentes de un issue ya creado; ante un título ambiguo, contenido incompatible u otro padre se detiene. No inventes pruebas superadas ni campos del Project. Un issue solo pasa a Done tras verificar la PR integrada.

### Selección obligatoria de labels para issues y PR

Antes de crear o actualizar un issue o una PR, consulta las labels existentes del repositorio y sus descripciones. Analiza el objetivo, el tipo de cambio (por ejemplo, corrección, mejora o documentación) y el área afectada; selecciona solo las etiquetas que encajen con su significado real.

- Presenta las labels propuestas y una justificación breve en el plan de la operación. Si ninguna encaja, indica «sin labels pertinentes» y explica por qué; no omitas el análisis.
- Para una PR, revisa también las labels del issue relacionado, pero no las copies automáticamente: contrástalas con los cambios reales.
- Incluye las labels elegidas mediante `--label <nombre>` repetido en `issue-create` o `issue-finish`. Este último las aplica al crear la PR o añade solo las que faltan a una existente. El plan registra la PR y sus etiquetas actuales; un cambio requiere replanificar.
- Conserva las etiquetas existentes salvo autorización para retirarlas. Si falta una etiqueta apropiada, propón su nombre y propósito sin crearla automáticamente.
- Después de ejecutar, consulta las labels del issue o la PR y comprueba que las aprobadas se hayan aplicado. Informa de cualquier diferencia.

Para `commit`, lee `subagents/commit-planner.md` si la plataforma puede ejecutarlo como subagente. Si no, el agente principal prepara el mismo JSON sin modificar Git durante la planificación. Valídalo contra `assets/commit-plan.schema.json`; el script repite las restricciones. El subagente nunca ejecuta comandos. Cada commit agrupa un cambio coherente y completo, incluidas sus pruebas y documentación inseparables, sin incorporar trabajo ajeno.

En `commit`, `scripts/validation.py` lee los archivos de configuración presentes y ejecuta las comprobaciones pertinentes. Si faltan `pom.xml`, scripts de `package.json` o Compose, informa `NOT_CONFIGURED` o `NOT_APPLICABLE`; jamás inventa comandos ni declara `PASS` sin ejecución. `commit` conserva los resultados fuera de los archivos versionados, asociados al SHA final del plan solo si el árbol queda limpio; con cambios locales ajenos no los atribuye al SHA y lo avisa.

### Evidencia de verificación de la PR

Quien revisa encuentra en la pestaña Artifacts qué se comprobó y sobre qué commit. Hay dos informes independientes: el del agente y el de GitHub Actions.

- **Reutilización.** Antes de publicar, `issue-finish` calcula el alcance completo de la PR frente a `develop`. Reutiliza un resultado anterior solo si describe el árbol comprobado (se ejecutó o no está configurado) y las rutas de ese grupo no cambiaron hasta HEAD, lo que cubre los cambios traídos por `update`; un fallo no se reutiliza: se repite. El resto lo ejecuta después del push y de crear o actualizar la PR: la comprobación es informativa y no condiciona la publicación. El plan lo detalla en `verification` (`reuse`, `run`): muéstralo con el resto de efectos.
- **Publicación.** El mismo plan de `issue-finish` lista la publicación del artefacto Markdown `informe-verificacion`, asociado al SHA publicado y comprobado, entre los efectos de su aprobación `explícita`: no añade una aprobación nueva. Se publica por la API REST o, con capturas, por la extensión `github/gh-pr-artifact`. Se republica en cada nueva publicación.
- **Informativa.** Un fallo al comprobar o al publicar el informe aparece en `warnings` y en la validación `artefacto-informe`, y nunca impide crear ni actualizar la PR. Tampoco altera los controles de `commit`, la relación con el issue, las labels ni las condiciones de fusión: `--merge` no atiende al informe.
- **Sin evidencia, sin artefacto.** Si no se ejecutó ninguna comprobación y no hay capturas, no se publica un artefacto vacío (`artefacto-informe: NOT_APPLICABLE`, o `BLOCKED` con el motivo si no se pudo determinar el alcance de la PR).
- **Estados.** El informe distingue `PASS`, `FAIL`, `PENDING`, `BLOCKED`, `NOT_CONFIGURED` y `NOT_APPLICABLE`; solo los dos primeros acreditan una comprobación ejecutada.

### Capturas de un cambio visual

Aplica «Cuándo hacer capturas» de `AGENTS.md`. Si no se espera una diferencia visible ni se han pedido capturas, omite todo este paso, incluido `--sin-capturas`.

Cuando corresponda, captura con el navegador de Orca solo los estados afectados, antes y después. Si falla, reintenta como máximo una vez en total. Si se demora o vuelve a fallar, detente y explica el motivo con `--sin-capturas "<motivo>"` o en tu informe. Publicar no exige capturas.

Guarda las imágenes fuera del repositorio y pásalas con `--captura-antes <ruta>` y `--captura-despues <ruta>` (repetibles; PNG, JPG, GIF o WebP de como máximo 10 MB y 50 en total; se emparejan por orden: la captura N de antes con la N de después).

Adjuntar imágenes exige la extensión oficial `github/gh-pr-artifact`. Compruébala con `gh extension list`: el script la invoca como `gh pr-artifact`, sin depender de que su binario esté en el PATH. Si hay capturas y no está instalada, pide permiso antes de ejecutar `gh extension install github/gh-pr-artifact`: es una autorización distinta de la de publicar y la skill nunca instala nada por su cuenta. Sin ella, `issue-finish` publica por REST, donde no hay adjuntos, y avisa de que las capturas no van adjuntas.

## Fase 3: planificar y aprobar

Llama a `scripts/git_flow.py` sin `--execute`. Lee el plan según `assets/operation-result.schema.json` y aplica la clase que el plan trae en `approval`:

| Clase | Operaciones | Protocolo |
|---|---|---|
| `directa` | `branch-start`, `issue-create`, `issue-start`, `update`, `commit`, `recover` | El plan revalida el estado antes de mutar; ejecútalo enseguida con `--execute --approve <approvalId>` sin esperar al usuario y reporta el resultado después. |
| `explícita` | `issue-finish` (push de la rama + PR, informe `informe-verificacion`, y `--merge` integra en `develop`) | Presenta acciones, ramas, PR, riesgo y efectos en GitHub —entre ellos qué se reutiliza, qué se ejecuta y cómo se publica el informe—, y espera una aprobación que se refiera a ese plan concreto. Es el único punto en el que el flujo pide permiso para publicar trabajo. |
| `reforzada` | `cleanup`, `publish` (destructivas o sobre ramas permanentes) | Presenta el plan, pide confirmación reforzada de ramas y efectos; `cleanup` crea referencia `backup/` antes de borrar. |

El `approvalId` es un mecanismo interno de revalidación: lo calcula el plan y lo usa el script; nunca se le pide al usuario que lo copie o apruebe un hash. Con clase `explícita` o `reforzada`, nunca interpretes silencio ni la sola invocación como aprobación.

## Fase 4: ejecutar y verificar

En clase `directa`, ejecuta inmediatamente después de planificar. En `explícita` y `reforzada`, solo tras la aprobación correspondiente, repite la operación y argumentos con `--execute --approve <approvalId>`. El script revalida el plan antes de modificar estado. Después consulta `status` o `review` y documenta cada validación como `PASS`, `FAIL`, `PENDING`, `BLOCKED`, `NOT_CONFIGURED` o `NOT_APPLICABLE` según la evidencia. Usa `templates/execution-report.md` para el informe.

Tras `commit`, comunica el SHA al que quedaron asociados los resultados (`evidence`) o la advertencia de que no se atribuyeron. Tras `issue-finish`, comunica qué se reutilizó y qué se ejecutó, el estado real de cada comprobación, el artefacto publicado (número, modo y adjuntos) y todas las advertencias: las comprobaciones fallidas o sin ejecutar y un informe no publicado no bloquean la PR, pero quien revisa debe verlo. Un `PASS` de la operación acredita que la PR se publicó, no que las pruebas pasaran.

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
6. La evidencia es informativa: infórmala siempre, también cuando falla, y nunca la uses para bloquear una PR ni para ocultar un fallo.
7. No publiques credenciales ni datos personales en informes o capturas; la skill oculta lo que reconoce y rechaza lo que no puede ocultar.
