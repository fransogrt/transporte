---
type: decision
description: Decisiones vigentes que afectan a todo el proyecto.
---

# Decisiones comunes

## ADR 1 — Integrar mediante PR en tres ramas permanentes

**Contexto.** El proyecto tiene `develop`, `release` y `main`; `develop` es la rama predeterminada. Branch Policy valida las PR entre ellas y desde ramas de trabajo. Los rulesets activos permiten squash hacia `develop` y solo merge commit hacia `release` y `main`. El flujo de dos ramas de la referencia docente no corresponde a este repositorio.

**Decisión.** Las ramas de trabajo llegan a `develop` por PR y, cuando los rulesets lo permitan, se integran con squash. Las promociones son `develop → release → main` por PR y conservan la ascendencia. La skill impide commits y pushes directos a las ramas permanentes. Para un plan sin issue puede proponer una rama `feature/<slug>` en un worktree separado; con issue, usa `<tipo>/<N>-<slug>`.

**Alternativas descartadas.** Merge local seguido de push directo y adopción del flujo docente de dos ramas: ambos contradicen las reglas solicitadas para este proyecto. Rebase de promoción: no conserva la ascendencia exigida.

**Consecuencias.** Los scripts deben detener la promoción si el método de merge es incompatible con los rulesets. Un issue no se cierra ni se marca `Done` hasta verificar su integración.
