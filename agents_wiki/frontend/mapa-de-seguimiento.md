---
description: Representación animada y accesible de una ruta de expedición autorizada por el backend.
---

# Mapa de seguimiento

El mapa muestra origen, destino, ruta contratada y la separación visual entre tramos completados, activo y pendientes. El vehículo cambia de icono según el medio de transporte del tramo actual.

La animación es solo de presentación: interpola la posición dentro del tramo autorizado y se detiene al terminarlo hasta que el backend comunique un nuevo estado. Al recargar, recupera ruta y estado del servidor; no confirma recogidas, avances ni entregas.

Debe ofrecer cronología textual, pausa y respeto de la preferencia de movimiento reducido. Si falla la cartografía, el seguimiento textual sigue disponible. La especificación atribuye el requisito de mapa a una indicación verbal del profesor; el diseño concreto y las tecnologías cartográficas siguen sujetos a validación.

**Fuente:** [Especificación unificada](../fuentes/transportes_levante.html), apartados 10.4 y 17.6.
