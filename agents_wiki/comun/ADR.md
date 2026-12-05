---
description: Decisiones vigentes que afectan a todo el proyecto.
---

# Decisiones comunes

## ADR-01 · Retirar AI Code Review de la integración

**Contexto:** El workflow de revisión automática dependía de OpenCode, OmniRoute y Tailscale. Su ejecución podía quedar pendiente, cancelarse o devolver una respuesta incompleta, bloqueando PRs sin un resultado de revisión verificable.
**Decisión:** Retirar el agente, su configuración, el workflow y los scripts asociados. `develop` conserva la validación `validate-branch` de Branch Policy. El requisito `ai-review/quality-gate` se retira del ruleset de GitHub por separado, ya que el ruleset no se versiona mediante esta PR.
**Alternativas descartadas:** Seguir ampliando los tiempos y la lógica de particionado del revisor: aumentaría el coste y la complejidad sin resolver la dependencia del servicio externo.
**Consecuencias:** Las PR dejan de tener una revisión automática de código por IA. Las revisiones humanas y las demás comprobaciones configuradas siguen siendo responsabilidad del flujo de integración. La skill Git consulta los checks que GitHub exige en cada momento, sin depender de un estado de IA fijo.

## ADR-02 · Integrar mediante PR en tres ramas permanentes

**Contexto:** El proyecto tiene `develop`, `release` y `main`; `develop` es la rama predeterminada. Branch Policy valida las PR entre ellas y desde ramas de trabajo. Los rulesets activos permiten squash hacia `develop` y solo merge commit hacia `release` y `main`. El flujo de dos ramas de la referencia docente no corresponde a este repositorio.
**Decisión:** Las ramas de trabajo llegan a `develop` por PR y, cuando los rulesets lo permitan, se integran con squash. Las promociones son `develop → release → main` por PR y conservan la ascendencia. La skill impide commits y pushes directos a las ramas permanentes. Para un plan sin issue puede proponer una rama `feature/<slug>` en un worktree separado; con issue, usa `<tipo>/<N>-<slug>`.
**Alternativas descartadas:** Merge local seguido de push directo y adopción del flujo docente de dos ramas: ambos contradicen las reglas solicitadas para este proyecto. Rebase de promoción: no conserva la ascendencia exigida.
**Consecuencias:** Los scripts deben detener la promoción si el método de merge es incompatible con los rulesets. Un issue no se cierra ni se marca `Done` hasta verificar su integración.

## ADR-03 · Consultar la wiki y delegar el análisis y la verificación en do-code

**Contexto:** Los cambios directos y los planes aprobados comparten reglas
del proyecto que conviene consultar antes de editar y comprobar al terminar.
**Decisión:** `do-code` recibe una tarea directa o un plan aprobado con un
paso opcional. Consulta la wiki local en cada ejecución y usa dos subagentes
de solo lectura para analizar el impacto y revisar el cambio. El agente
principal implementa y ejecuta las pruebas.
**Alternativas descartadas:** Hacer optativa la wiki dejaría su consulta
sujeta a cada ejecución. Delegar también la edición dificultaría mantener
el alcance y coordinar cambios sobre los mismos archivos.
**Consecuencias:** Cada ejecución identifica las fuentes aplicadas y deja
constancia de la verificación. El flujo requiere acceso a la wiki y
capacidad de delegación.

## ADR-04 · La wiki sigue el modelo docente actual y sus reglas viven en una skill local

**Contexto:** La wiki usaba el formato OKF 0.3, con metadatos `type` y tres páginas de normativa dentro de la propia wiki (`OKF.md`, `wiki-read.md` y `wiki-update.md`). El modelo docente actual no usa esas convenciones: la estructura de carpetas y los nombres expresan el tipo de documentación, y las reglas para leer y escribir la wiki van en una skill.
**Decisión:** La wiki sigue el modelo docente actual y sus reglas están en la skill local `.agents/skills/wiki/SKILL.md`, que se carga antes de leerla o modificarla. La configuración del proyecto pasa de `agents.config.js` a `agents.config.json`.
**Alternativas descartadas:** Mantener las páginas de normativa en la wiki: duplican reglas que deben vivir en la skill y pertenecen al modelo anterior. Instalar `agent-kit` y enlazar su skill global `k-wiki`: se decidió no instalarlo; las reglas se versionan en este repositorio.
**Consecuencias:** Se retiran `OKF.md`, `wiki-read.md` y `wiki-update.md`; el índice solo lista páginas vigentes; las skills del repositorio consultan la wiki cargando la skill local en lugar de las páginas retiradas.
