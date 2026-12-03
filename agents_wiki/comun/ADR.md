---
type: decision
description: Decisiones vigentes que afectan a todo el proyecto.
---

# Decisiones comunes

## ADR 001. Consultar la wiki y delegar el análisis y la verificación en do-code

**Contexto.** Los cambios directos y los planes aprobados comparten reglas
del proyecto que conviene consultar antes de editar y comprobar al terminar.

**Decisión.** `do-code` recibe una tarea directa o un plan aprobado con un
paso opcional. Consulta la wiki local en cada ejecución y usa dos subagentes
de solo lectura para analizar el impacto y revisar el cambio. El agente
principal implementa y ejecuta las pruebas.

**Alternativas descartadas.** Hacer optativa la wiki dejaría su consulta
sujeta a cada ejecución. Delegar también la edición dificultaría mantener
el alcance y coordinar cambios sobre los mismos archivos.

**Consecuencias.** Cada ejecución identifica las fuentes aplicadas y deja
constancia de la verificación. El flujo requiere acceso a la wiki y
capacidad de delegación.
