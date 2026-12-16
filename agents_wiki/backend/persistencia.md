---
description: Acceso JDBC del catálogo, organización de repository y dao, configuración de MariaDB y reglas de integridad e históricos.
---

# Persistencia

## Acceso a datos y carpetas

La implementación está en
`back/src/main/java/es/transporteslevante/modules/logistics/internal/persistence/`:

- `repository/` contiene el repositorio del catálogo. Ejecuta las consultas
  y actualizaciones con `JdbcClient`, reconstruye modelos y obtiene los DTO
  internos de respuesta.
- `dao/` contiene únicamente `.gitkeep`. Es un espacio reservado, sin clases
  ni llamadas desde el repositorio.

La implementación `CatalogServiceImpl`, en `internal/domain/service/impl/`,
utiliza el repositorio directamente y delimita las transacciones; es la única
clase de `domain/` que lo hace y la interfaz `CatalogService` no depende de
persistencia (ADR-09 de [Decisiones del backend](ADR.md)). No hay un paso
intermedio por DAO. Esta distribución aplica ADR-08 de
[Decisiones del backend](ADR.md).

`back/pom.xml` declara Spring Data JPA como dependencia, pero el catálogo
usa JDBC: no tiene entidades anotadas con `@Entity` ni repositorios Spring
Data JPA. Los records de `internal/domain/model/` son modelos del dominio,
no entidades JPA.

## Catálogo territorial

El módulo `logistics` usa MariaDB a través de Spring JDBC para el catálogo. Flyway administra el esquema. Las migraciones en `back/src/main/resources/db/migration/` crean las tablas, cargan los códigos INE peninsulares y asignan las cuatro zonas con sus centros y las capitales de provincia. El resto de datos territoriales se excluye según el ADR-04 de [Decisiones del backend](ADR.md). Las migraciones contienen los datos de carga y se aplican sin descargas al arrancar.

Las claves foráneas preservan las relaciones entre comunidades, provincias y municipios, y bloquean bajas de registros con referencias. La clave foránea de la capital incluye el código de la provincia para garantizar su pertenencia.

La carga incluye 15 comunidades, 47 provincias y 7.975 municipios. Las 47 parejas
capital/zona y los cuatro centros logísticos se contrastan en
`back/src/test/java/es/transporteslevante/modules/logistics/CatalogIntegrationTest.java`
con la tabla del enunciado (`fuentes/enunciado/enunciado-transporte.pdf`, página 17).
La búsqueda convierte el código ASCII municipal a `utf8mb4` al compararlo con
texto Unicode, sin cambiar el almacenamiento ni el orden de los códigos.

La conexión se configura con `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD`. Los valores predeterminados de URL y usuario se declaran en `back/src/main/resources/application.properties`.

Para ejecutar las pruebas de integración del catálogo con `mvn -f back/pom.xml test`, usa una base MariaDB desechable y configura `TERRITORIAL_DB_TEST_URL`, `TERRITORIAL_DB_TEST_USER` y `TERRITORIAL_DB_TEST_PASSWORD`.

Flyway migra la base al arrancar las pruebas. Se puede repetir el comando sobre
la misma base para verificar los checksums sin recargar datos. Sin la URL de
pruebas, la clase de integración se omite: un build correcto en ese caso no
demuestra ni la carga ni el CRUD sobre MariaDB.

## Integridad e históricos

La especificación prevé persistir también tramos, categorías, clientes, trabajadores, carritos, pedidos, expediciones, bultos, rutas contratadas, eventos de seguimiento y movimientos económicos.

Los datos contractuales de una expedición son históricos: ruta, kilómetros, duración, medio, categoría, tarifa y precio aplicados no se recalculan con cambios del catálogo. Las referencias geográficas se conservan por código de municipio.

Las restricciones clave incluyen identificadores comerciales únicos, cobros bancarios no duplicados, cantidades y medidas positivas, orden único de tramos por expedición y ausencia de tramos bidireccionales duplicados. Las actualizaciones concurrentes de pedidos deben reevaluar sus invariantes antes de persistir cambios.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 14.
