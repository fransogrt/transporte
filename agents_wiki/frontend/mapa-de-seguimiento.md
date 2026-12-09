---
description: Representación animada y accesible de una ruta de expedición autorizada por el backend.
---

# Mapa de seguimiento

El mapa muestra el origen, el destino y la ruta contratada. Distingue los tramos completados, el activo y los pendientes. El icono del vehículo refleja el medio del tramo activo, ya sea camión, tren o avión.

## Comportamiento

- Antes de la recogida, el vehículo permanece en el origen.
- Al autorizarse un tramo, la interfaz interpola la posición dentro de ese tramo. Al llegar a su final visual, espera un nuevo estado del backend.
- Al recargar, la vista recupera del servidor la ruta y el estado vigentes. Si la expedición está entregada, muestra el vehículo en el destino y la animación se detiene.

Debe ofrecer cronología textual, pausa y respeto de la preferencia de movimiento reducido. Si falla la cartografía, el seguimiento textual sigue disponible. La especificación atribuye el requisito de mapa a una indicación verbal del profesor; el diseño concreto y las tecnologías cartográficas siguen sujetos a validación.

## Integración en Angular

El mapa y la cronología son componentes de la funcionalidad de seguimiento. La consulta del estado y los modelos de respuesta se organizan por controlador en `api/`, según el ADR-02 de [Decisiones de frontend](ADR.md) y la [estructura de carpetas](arquitectura.md). La animación queda en la interfaz y utiliza exclusivamente los datos autorizados por el servidor. El seguimiento público consume la representación que aplica la [regla de privacidad](../dominio/seguimiento.md).

[Especificación unificada, apartados 10.4 y 17.6](../fuentes/transportes_levante.html#s10)
