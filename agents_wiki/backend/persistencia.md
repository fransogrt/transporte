---
description: Datos históricos, integridad y migraciones previstas para la persistencia relacional.
---

# Persistencia

La especificación prevé MariaDB y migraciones Flyway. La persistencia debe mantener el catálogo geográfico, tramos y categorías, además de clientes, trabajadores, carritos, pedidos, expediciones, bultos, rutas contratadas, eventos de seguimiento y movimientos económicos.

Los datos contractuales de una expedición son históricos: ruta, kilómetros, duración, medio, categoría, tarifa y precio aplicados no se recalculan con cambios del catálogo. Las referencias geográficas se conservan por código de municipio.

Las restricciones clave incluyen identificadores comerciales únicos, cobros bancarios no duplicados, cantidades y medidas positivas, orden único de tramos por expedición y ausencia de tramos bidireccionales duplicados. Las actualizaciones concurrentes de pedidos deben reevaluar sus invariantes antes de persistir cambios.

**Fuente:** [Especificación unificada](../fuentes/transportes_levante.html), apartado 14.
