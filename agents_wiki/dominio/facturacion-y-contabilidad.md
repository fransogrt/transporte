---
description: Cobros, facturas emitidas, albaranes, gastos y consultas contables.
---

# Facturación y contabilidad

Un cobro es una transferencia entrante asociada a un pedido. El primer cobro válido genera una única factura emitida para todo el pedido, incluso si el pago está fraccionado. La factura conserva los importes, tipo de IVA y datos relevantes del cliente para no cambiar su contenido histórico.

Cada expedición genera un albarán al recogerse. El albarán acredita la mercancía transportada y se firma en la entrega; no necesita incluir importes.

La contabilidad también gestiona facturas recibidas de gastos operativos y sus pagos salientes. Las facturas recibidas son inmutables: se pueden añadir pagos, pero no modificar sus datos económicos. Las consultas contables incluyen la liquidación trimestral de IVA y el saldo bancario esperado a partir de movimientos confirmados.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 11.
