---
description: Configuración de MariaDB, migraciones del catálogo territorial y reglas de integridad e históricos.
---

# Persistencia

## Catálogo territorial

El módulo `logistics` usa MariaDB a través de Spring JDBC para el catálogo. Flyway administra el esquema. Las migraciones en `backend/src/main/resources/db/migration/` crean las tablas, cargan los códigos INE peninsulares y asignan las cuatro zonas con sus centros y las capitales de provincia. El resto de datos territoriales se excluye según el ADR-04 de [Decisiones del backend](ADR.md). Las migraciones contienen los datos de carga y se aplican sin descargas al arrancar.

Las claves foráneas preservan las relaciones entre comunidades, provincias y municipios, y bloquean bajas de registros con referencias. La clave foránea de la capital incluye el código de la provincia para garantizar su pertenencia.

La conexión se configura con `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD`. Los valores predeterminados de URL y usuario se declaran en `backend/src/main/resources/application.properties`.

Para ejecutar las pruebas de integración del catálogo con `mvn -f backend/pom.xml test`, usa una base MariaDB desechable y configura `TERRITORIAL_DB_TEST_URL`, `TERRITORIAL_DB_TEST_USER` y `TERRITORIAL_DB_TEST_PASSWORD`.

## Integridad e históricos

La especificación prevé persistir también tramos, categorías, clientes, trabajadores, carritos, pedidos, expediciones, bultos, rutas contratadas, eventos de seguimiento y movimientos económicos.

Los datos contractuales de una expedición son históricos: ruta, kilómetros, duración, medio, categoría, tarifa y precio aplicados no se recalculan con cambios del catálogo. Las referencias geográficas se conservan por código de municipio.

Las restricciones clave incluyen identificadores comerciales únicos, cobros bancarios no duplicados, cantidades y medidas positivas, orden único de tramos por expedición y ausencia de tramos bidireccionales duplicados. Las actualizaciones concurrentes de pedidos deben reevaluar sus invariantes antes de persistir cambios.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 14.
