---
description: Contratación, pagos, estados y conservación histórica de pedidos y expediciones.
---

# Pedidos y expediciones

Un pedido es la operación comercial que agrupa una o varias expediciones. Cada expedición es una operación logística independiente con origen, destino, ruta, precio y seguimiento. Sus bultos son líneas de unidades iguales; no se confunde el estado comercial del pedido con el estado logístico de cada expedición.

El cliente calcula una expedición, la añade al carrito y contrata el pedido. La contratación es atómica: si falla cualquier expedición no se crea un pedido parcial ni se vacía el carrito. Las expediciones del carrito se consultan o eliminan; para cambiarlas se calcula una nueva.

Al contratar se congela la información contractual relevante: categoría, tarifa, precio, kilómetros, duración y ruta. Los cambios posteriores del catálogo no afectan al pedido.

El pedido puede estar pendiente de pago, recibido, pendiente del segundo pago, enviado, entregado o cancelado. Solo se cancela entero antes del primer cobro. El primer cobro genera la factura y confirma comercialmente el pedido; la recogida exige pago completo. El pedido pasa a enviado con la primera recogida y a entregado al entregar su última expedición.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 3, 8 y 9.
