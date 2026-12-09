---
description: Flujo Git del proyecto, con ramas permanentes, PR y worktrees de trabajo.
---

# Flujo Git

El proyecto utiliza `develop` para integración y rama predeterminada, `release` para preparación de una publicación y `main` para la versión final. Las ramas de trabajo se integran en `develop` mediante pull request. Las promociones son `develop → release` y `release → main`, también mediante pull request. El workflow Branch Policy permite además `release → develop`.

Cada issue puede tener una rama y un worktree propios, por ejemplo `feature/12-calculo-rutas`. Para un plan sin issue, el agente puede proponer un slug como `feature/git-skill`. La skill `do-git-actions` valida el nombre y crea las ramas nuevas desde el `develop` remoto. También reutiliza ramas locales o remotas y sus worktrees registrados, sin renombrarlos ni cambiar el checkout invocante. Las implementaciones se realizan en el worktree de trabajo.

Según ADR-07 de `comun/ADR.md`, iniciar un issue no exige ejecutar desde `develop`: se elige explícitamente una rama existente, se reutiliza la rama de trabajo actual o se busca una única rama numerada. La planificación comprueba SHAs y rutas para detectar cambios antes de ejecutar. Una recuperación parcial requiere un nuevo plan, que completa los recursos ausentes sin repetir la creación remota. Un destino con cambios pendientes permanece protegido.

Antes de crear issues, el agente examina si una tarea agrupa entregables verificables independientes y propone partirla aunque la persona no lo haya pedido. Explica el desglose completo y las relaciones padre–subissue y «bloqueado por»; crea cada issue solo tras aprobar el plan GitHub específico (ADR-06 de `comun/ADR.md`). Las etiquetas se eligen entre las existentes. Los nuevos issues usan relaciones nativas y se incorporan al Project en `Todo`; una rama nueva creada mediante `gh issue develop` se vincula en Development y su PR hereda el enlace. Las PR nuevas mencionan `Fixes #N`, que GitHub vincula en Development y cierra al fusionar en `develop`. La mención `Refs #N` por sí sola no acredita el enlace Development.

La skill presenta primero un plan de la operación. Para ejecutar una mutación necesita aprobación explícita para ese plan y revalida el estado inmediatamente antes de actuar. Los scripts impiden pushes directos a las ramas permanentes, force-push, rebase, stash y eliminación de trabajo no integrado. GitHub decide si permite una integración.

El ruleset activo de `develop` permite squash y merge commit, requiere `validate-branch` y no exige aprobaciones numéricas. Los rulesets de `release` y `main` permiten solo merge commit y exigen una aprobación; además requieren aprobación del último push. Las promociones conservan así la ascendencia. Si esas reglas cambian y resultan incompatibles, la skill detiene la promoción sin modificar protecciones. Un issue solo pasa a `Done` después de comprobar que su PR se integró en `develop`; crear la PR no basta.

Antes de integrar se comprueban el SHA actual, los checks exigidos por el ruleset, las aprobaciones requeridas y el estado de merge que devuelve GitHub.

Las ramas existentes sin vínculo nativo pueden publicarse con una PR que incluya `Fixes #N`; no se afirma que la rama esté vinculada en Development. La relación de cierre de la PR se comprueba en GitHub al publicarla y antes de limpiar la rama integrada. Una PR existente sin relación verificable requiere corregirla y replanificar.

Las operaciones y sus argumentos viven en la skill `do-git-actions`. Esta página describe el procedimiento vigente, sin duplicar la implementación de los scripts.

La selección de etiquetas se analiza para issues y PR según su objetivo y cambios reales. El flujo de publicación permite añadir etiquetas existentes al crear una PR o actualizarla, sin retirar las anteriores. El plan incluye la identidad de la PR y sus etiquetas actuales; los cambios invalidan la aprobación. Tras publicar comprueba que las etiquetas solicitadas y las previas siguen presentes antes de permitir el merge. Este comportamiento se implementa en `.agents/skills/do-git-actions/scripts/git_flow.py`.
