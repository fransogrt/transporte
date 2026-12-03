---
type: decision
description: Decisiones vigentes que afectan a todo el proyecto.
---

# Decisiones comunes

## ADR 1 — Retirar AI Code Review de la integración

**Contexto.** El workflow de revisión automática dependía de OpenCode, OmniRoute y Tailscale. Su ejecución podía quedar pendiente, cancelarse o devolver una respuesta incompleta, bloqueando PRs sin un resultado de revisión verificable.

**Decisión.** Retirar el agente, su configuración, el workflow y los scripts asociados. `develop` conserva la validación `validate-branch` de Branch Policy. El requisito `ai-review/quality-gate` se retira del ruleset de GitHub por separado, ya que el ruleset no se versiona mediante esta PR.

**Alternativas descartadas.** Seguir ampliando los tiempos y la lógica de particionado del revisor: aumentaría el coste y la complejidad sin resolver la dependencia del servicio externo.

**Consecuencias.** Las PR dejan de tener una revisión automática de código por IA. Las revisiones humanas y las demás comprobaciones configuradas siguen siendo responsabilidad del flujo de integración. La skill Git consulta los checks que GitHub exige en cada momento, sin depender de un estado de IA fijo.
