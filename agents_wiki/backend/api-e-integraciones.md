---
description: Contratos HTTP, mensajería y reglas de idempotencia para sistemas externos.
---

# API e integraciones

La cotización pública calcula una expedición sin persistirla. La contratación integrada y la cancelación se autentican con clave API; una clave ausente, incorrecta o revocada se rechaza sin identificar al cliente en el cuerpo de la petición.

La contratación externa procesa las expediciones en el orden recibido y es atómica. Las validaciones deben devolver el primer motivo aplicable según el orden definido por el contrato. La cancelación repetida de un pedido ya cancelado no genera nuevos efectos.

RabbitMQ comunica cambios relevantes de pedidos, facturas y seguimiento a la empresa cliente. Los cobros recibidos del banco son idempotentes: una misma transferencia no puede crear dos cobros. Los pagos salientes solo se registran tras la confirmación del banco.

La adopción de una outbox transaccional es una mejora propuesta para publicar mensajes de forma fiable, no un requisito confirmado.

**Fuente:** [Especificación unificada](../fuentes/transportes_levante.html), apartados 15 y 16.
