---
type: tecnico
description: Flujo Git del proyecto, con ramas permanentes, PR y worktrees de trabajo.
---

# Flujo Git

El proyecto utiliza `develop` para integración y rama predeterminada, `release` para preparación de una publicación y `main` para la versión final. Las ramas de trabajo se integran en `develop` mediante pull request. Las promociones son `develop → release` y `release → main`, también mediante pull request. El workflow Branch Policy permite además `release → develop`.

Cada issue puede tener una rama y un worktree propios, por ejemplo `feature/12-calculo-rutas`. Para un plan sin issue, el agente puede proponer un slug como `feature/git-skill`. La skill `do-git-actions` valida el nombre y crea el worktree desde el `develop` remoto. La carpeta principal permanece en `develop`; los cambios de implementación se hacen en el worktree de la rama de trabajo.

La skill presenta primero un plan de la operación. Para ejecutar una mutación necesita aprobación explícita para ese plan y revalida el estado inmediatamente antes de actuar. Los scripts impiden pushes directos a las ramas permanentes, force-push, rebase, stash y eliminación de trabajo no integrado. GitHub decide si permite una integración.

El ruleset activo de `develop` permite squash y merge commit, requiere `validate-branch` y `ai-review/quality-gate`, y no exige aprobaciones numéricas. Los rulesets de `release` y `main` permiten solo merge commit y exigen una aprobación; además requieren aprobación del último push. Las promociones conservan así la ascendencia. Si esas reglas cambian y resultan incompatibles, la skill detiene la promoción sin modificar protecciones. Un issue solo pasa a `Done` después de comprobar que su PR se integró en `develop`; crear la PR no basta.

El workflow AI Code Review se ejecuta en PRs hacia `develop` desde el mismo repositorio y publica `ai-review/quality-gate` para el SHA revisado. Bloquea hallazgos `HIGH` y `CRITICAL` cuando su ejecución termina correctamente. El ruleset exige ese estado para integrar en `develop`. Antes de integrar se comprueban el SHA actual, los checks, las aprobaciones exigidas y el estado de merge que devuelve GitHub.

Las operaciones y sus argumentos viven en la skill `do-git-actions`. Esta página describe el procedimiento vigente, sin duplicar la implementación de los scripts.
