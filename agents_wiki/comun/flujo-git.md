---
description: Flujo Git del proyecto, con ramas permanentes, PR, worktrees de trabajo, checks que se ejecutan en las PR hacia develop y evidencias de verificación que se publican con la PR.
---

# Flujo Git

Cada encargo comienza con una issue que identifica el resultado, el alcance
y sus criterios de aceptación. Si es una tarea directa, se busca o crea la
issue y su rama antes de editar. Si comienza por `do-plan`, se acuerda
primero el plan; al cerrarlo se prepara la issue y la rama antes de guardar
el archivo del plan. La planificación no inicia su implementación. Según
ADR-10 de `comun/ADR.md`, `develop` nunca es un lugar de trabajo ni de
commits: recibe cambios solo mediante PR.

El proyecto utiliza `develop` para integración y rama predeterminada, `release` para preparación de una publicación y `main` para la versión final. Las ramas de trabajo se integran en `develop` mediante pull request. Las promociones son `develop → release` y `release → main`, también mediante pull request. El workflow Branch Policy permite además `release → develop`.

Cada issue puede tener una rama y un worktree propios, por ejemplo `feature/calculo-rutas`; los nombres de rama no llevan el número del issue. Solo si la persona pide expresamente trabajar sin issue se prepara una rama aislada. La skill `do-git-actions` valida el nombre y crea las ramas nuevas de issue desde el `develop` remoto mediante `gh issue develop`, que las deja vinculadas en Development. También reutiliza ramas locales o remotas y sus worktrees registrados, sin renombrarlos ni cambiar el checkout invocante. Las implementaciones se realizan en el worktree de trabajo.

Según ADR-07 de `comun/ADR.md`, iniciar un issue no exige ejecutar desde `develop`: se elige explícitamente una rama existente, se reutiliza la rama de trabajo actual o se busca la única rama del issue vinculada en Development. La planificación comprueba SHAs y rutas para detectar cambios antes de ejecutar. Una recuperación parcial requiere un nuevo plan, que completa los recursos ausentes sin repetir la creación remota. Un destino con cambios pendientes permanece protegido. Si el checkout está en `develop` u otra rama permanente, la issue pedida trae siempre su rama asociada creada desde `develop` (ADR-08): en `develop` no se comitea directamente.

Antes de crear issues, el agente examina si una tarea agrupa entregables verificables independientes y propone partirla aunque la persona no lo haya pedido. Explica el desglose completo y las relaciones padre–subissue y «bloqueado por»; la conformidad con el desglose autoriza crear issues y sus ramas (clase `directa`, ADR-08 de `comun/ADR.md`). Las etiquetas se eligen entre las existentes. Los nuevos issues usan relaciones nativas y se incorporan al Project en `Todo`; una rama nueva creada mediante `gh issue develop` se vincula en Development y su PR hereda el enlace. Las PR nuevas mencionan `Fixes #N`, que GitHub vincula en Development y cierra al fusionar en `develop`. La mención `Refs #N` por sí sola no acredita el enlace Development.

La skill presenta primero un plan de la operación, que trae su clase de aprobación (`directa`, `explícita`, `reforzada`; ADR-08 de `comun/ADR.md`): el plan se revalida inmediatamente antes de ejecutar y solo el push (`issue-finish`) y las operaciones destructivas o sobre ramas permanentes (`cleanup`, `publish`) esperan una aprobación explícita del usuario. Los scripts impiden pushes directos a las ramas permanentes, force-push, rebase, stash y eliminación de trabajo no integrado. GitHub decide si permite una integración.

El ruleset activo de `develop` permite squash y merge commit, requiere `validate-branch` y no exige aprobaciones numéricas. Los rulesets de `release` y `main` permiten solo merge commit y exigen una aprobación; además requieren aprobación del último push. Las promociones conservan así la ascendencia. Si esas reglas cambian y resultan incompatibles, la skill detiene la promoción sin modificar protecciones. Un issue solo pasa a `Done` después de comprobar que su PR se integró en `develop`; crear la PR no basta.

Cada PR hacia `develop` y cada push a `develop` ejecutan además el workflow CI (`.github/workflows/ci.yml`), con un check por parte: `ci-backend` y `ci-frontend`. Qué prueba cada uno se cuenta en [Calidad y pruebas](calidad.md). Dos checks informativos, `ci-informe` y `ci-publicacion`, publican el resultado de esa ejecución como artefacto de la PR sin alterar la conclusión de las pruebas. El ruleset no los exige todavía: informan del resultado en la PR y no bloquean la integración; exigir los dos checks de pruebas queda pendiente de la persona usuaria (ADR-12 de `comun/ADR.md`). La skill solo comprueba los checks que GitHub exige, así que `issue-finish --merge` puede integrar una PR antes de que CI termine o con CI en rojo: quien revisa comprueba los dos checks en la PR antes de pedir la integración.

Al empezar o retomar una tarea y antes de abrir o actualizar su PR, se
ejecuta `update` desde el worktree limpio de la issue. La operación trae
`origin/develop` e integra en la rama los commits que le falten. Los
conflictos se resuelven allí y se verifica el resultado antes de continuar
(ADR-11 de `comun/ADR.md`).

Antes de integrar se comprueban el SHA actual, los checks exigidos por el ruleset, las aprobaciones requeridas y el estado de merge que devuelve GitHub.

Las ramas existentes sin vínculo nativo pueden publicarse con una PR que incluya `Fixes #N`; no se afirma que la rama esté vinculada en Development. La relación de cierre de la PR se comprueba en GitHub al publicarla y antes de limpiar la rama integrada. Una PR existente sin relación verificable requiere corregirla y replanificar.

Las operaciones y sus argumentos viven en la skill `do-git-actions`. Esta página describe el procedimiento vigente, sin duplicar la implementación de los scripts.

El trabajo terminado se comprueba y se registra en commits atómicos: cada
uno contiene un cambio coherente y completo, con las pruebas y la
documentación que le corresponden. El PR hacia `develop` se abre cuando
lo indique la persona usuaria y lo permita el plan de publicación. Si
después aporta información o edita archivos manualmente, se revisan esos
cambios en la rama, se conservan y se actualizan las páginas de wiki
afectadas antes del siguiente commit o PR (ADR-10 de `comun/ADR.md`).

Al abrir o actualizar una PR, la skill `do-git-actions` publica en su pestaña Artifacts el informe `informe-verificacion`, asociado al SHA de la cabecera. Reutiliza los resultados que conservó `commit` o una publicación anterior mientras las rutas de cada comprobación no hayan cambiado, repite los que fallaron y ejecuta los que falten sobre todos los archivos de la PR; en cada nueva publicación se publica de nuevo. Son comprobaciones informativas: se ejecutan una vez publicada la rama y no condicionan la PR ni su fusión. Esa publicación forma parte de la misma aprobación que el push y no añade otra: quien aprueba el plan de `issue-finish` aprueba también el informe. Un fallo al comprobar o al publicar el informe se informa como advertencia y no impide publicar (ADR-13 de `comun/ADR.md`). El workflow CI publica por separado `informe-verificacion-ci` con el resultado real de sus jobs. Quien revisa comprueba el commit que describe cada informe antes de apoyarse en él. Las capturas de un cambio visual se adjuntan al informe del agente solo cuando la extensión `gh-pr-artifact` está instalada; instalarla exige un permiso propio de la persona usuaria, distinto del que autoriza publicar.

La selección de etiquetas se analiza para issues y PR según su objetivo y cambios reales. El flujo de publicación permite añadir etiquetas existentes al crear una PR o actualizarla, sin retirar las anteriores. El plan incluye la identidad de la PR y sus etiquetas actuales; los cambios invalidan la aprobación. Tras publicar comprueba que las etiquetas solicitadas y las previas siguen presentes antes de permitir el merge. Este comportamiento se implementa en `.agents/skills/do-git-actions/scripts/git_flow.py`.
