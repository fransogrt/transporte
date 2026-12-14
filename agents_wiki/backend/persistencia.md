---
description: Datos históricos, integridad y migraciones previstas para la persistencia relacional.
---

# Persistencia

El backend declara ya en `backend/pom.xml` las dependencias de Flyway (`flyway-core` y el módulo `flyway-mysql`, que aporta el soporte de MariaDB) y del driver de MariaDB. Todavía no hay conexión a base de datos configurada ni migraciones creadas: la configuración JPA y las primeras migraciones llegarán con la primera persistencia real.

La especificación prevé MariaDB y migraciones Flyway. La persistencia debe mantener el catálogo geográfico, tramos y categorías, además de clientes, trabajadores, carritos, pedidos, expediciones, bultos, rutas contratadas, eventos de seguimiento y movimientos económicos.

Los datos contractuales de una expedición son históricos: ruta, kilómetros, duración, medio, categoría, tarifa y precio aplicados no se recalculan con cambios del catálogo. Las referencias geográficas se conservan por código de municipio.

Las restricciones clave incluyen identificadores comerciales únicos, cobros bancarios no duplicados, cantidades y medidas positivas, orden único de tramos por expedición y ausencia de tramos bidireccionales duplicados. Las actualizaciones concurrentes de pedidos deben reevaluar sus invariantes antes de persistir cambios.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 14.
