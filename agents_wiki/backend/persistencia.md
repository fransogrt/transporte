---
description: Acceso JPA del catálogo con un DAO por tabla cuyas consultas llama el repositorio, entidades y proyecciones en subcarpetas de repository, listados con capacidad de eliminación y ordenación, detalles por nivel, configuración de MariaDB y reglas de integridad e históricos.
---

# Persistencia

## Acceso a datos y carpetas

La implementación está en
`back/src/main/java/es/transporteslevante/modules/logistics/internal/persistence/`:

- `dao/` contiene un DAO por tabla: `CommunityDao`, `ProvinceDao`,
  `MunicipalityDao` y `ZoneDao`. Son el único lugar con `EntityManager`, JPQL,
  SQL nativo y sesión de Hibernate: cada uno tiene las consultas de su tabla y,
  donde el catálogo las usa, su bloqueo y sus escrituras, que vuelca antes de
  devolver; las zonas solo se consultan. Devuelven proyecciones, la entidad de
  la fila bloqueada o una referencia a una fila sin leerla.
- `repository/` contiene `CatalogRepository`, que no tiene consultas ni usa
  JPA: llama a los DAO, combina sus resultados y los convierte a modelos de
  dominio o a records de respuesta, y no expone entidades ni proxies. Solo
  entrega sin convertir la proyección `MunicipalityListingView`, con los hechos
  de eliminación de un municipio.
- `repository/entity/` contiene las entidades JPA del catálogo
  (`AutonomousCommunityEntity`, `ProvinceEntity`, `MunicipalityEntity` y
  `LogisticZoneEntity`), separadas del dominio.
- `repository/view/` contiene las proyecciones de lectura (`CommunityView`,
  `ProvinceView`, `ProvinceRefView`, `MunicipalityView` y `ZoneView`) y los
  listados con recuento y capacidad de baja (`CommunityListingView`,
  `ProvinceListingView` y `MunicipalityListingView`), que los DAO construyen
  por JPQL, salvo el de municipios, que construyen desde tuplas de
  SQL nativo (ADR-12 de [Decisiones del backend](ADR.md)). Sus conversiones y las de las entidades son
  públicas porque cruzan paquetes, y siguen siendo internas al módulo.

La implementación `CatalogServiceImpl`, en `internal/domain/service/impl/`,
utiliza el repositorio directamente y es la única clase de `domain/` que lo
hace; la interfaz `CatalogService` no depende de persistencia (ADR-09 de
[Decisiones del backend](ADR.md)). No delimita transacciones: las declara el
caso de uso que la llama. Esta distribución aplica ADR-08 de
[Decisiones del backend](ADR.md), que fija el paso por DAO.

Los records de `internal/domain/model/` son modelos del dominio, no entidades
JPA: no llevan anotaciones de persistencia ni dependen de Hibernate. La raíz
guarda los territorios y la zona logística; `ref/`, las referencias ligeras
(`ProvinceRef`, `MunicipalityRef`); y `value/`, los tipos de valor
(`IneCode`, `TerritorialName`, `MunicipalityOrder`). Los detalles por nivel
(`CommunityDetail`, `ProvinceDetail`) no son modelos: son records de datos de
`internal/domain/dto/`, que reúnen un territorio con la lista completa de sus
hijos. En la raíz de `model/`,
`DeletionStatus` expresa si un territorio se puede borrar y con qué motivo. Las entidades solo se usan desde `persistence/` y `CatalogRepository` no depende de JPA:
`back/src/test/java/es/transporteslevante/modules/logistics/CatalogArchitectureTest.java`
lo comprueba con ArchUnit. El catálogo no usa repositorios de Spring Data:
`back/pom.xml` incluye ese arranque por su configuración automática de JPA.

## Entidades y asociaciones

Las entidades mapean las tablas de Flyway (`autonomous_communities`,
`provinces`, `municipalities` y `logistic_zones`) con acceso por campo. Todas
sus asociaciones `@ManyToOne` son diferidas y ninguna borra en cascada. No hay
lados inversos ni colecciones, así que abrir una tabla no carga el árbol
completo.

El esquema y la carga iniciales asignan a cada municipio un identificador
estable, `id`, que es su clave primaria: el INE no es único y las capitales y los
centros de zona se referencian por identificador (ADR-13 de
[Decisiones del backend](ADR.md)). `MunicipalityDao` comprueba en el alta bajo
bloqueo si el código ya existe. Al trasladar se actualiza la misma fila, aunque su
nuevo código coincida con otro. El identificador desempata en la paginación.

La capital de `ProvinceEntity` se escribe en `capitalId`. Su
asociación es de solo lectura y se mapea únicamente por `capital_id`: una
asociación que incluye la segunda columna de la clave ajena compuesta
`(capital_id, code) -> municipalities(id, province_code)` no puede ser
diferida y obligaría a leer la capital al cargar cada provincia. La clave ajena
compuesta se conserva en la base y sigue exigiendo que la capital sea un
municipio de la propia provincia.

## Lecturas y detalles por nivel

Los listados son proyecciones: el constructor expresado en JPQL crea el record
de respuesta sin cargar entidades. Listar comunidades es una sentencia con una
subconsulta correlacionada que cuenta sus provincias sin cargarlas; listar
provincias, otra, que cuenta los municipios y lee el nombre de la capital y de
la zona con un `LEFT JOIN`, sin cargar los municipios. El listado de
municipios es SQL nativo, en dos sentencias (página y recuento), y consulta de
paso los hechos que deciden si cada municipio se puede borrar —hermanos,
capital de y centro de zona— (ADR-12 de
[Decisiones del backend](ADR.md)).

Las lecturas de un territorio devuelven modelos del dominio con sus referencias
ligeras resueltas:

- `community(code)` y `province(code)` devuelven la cabecera. La de provincia
  reúne en una sentencia los nombres de su comunidad, su zona con el centro y
  su capital opcional.
- `communityDetail(code)` abre una comunidad: la devuelve con sus provincias en
  dos sentencias. Los nombres del centro y de la capital se leen por `JOIN`;
  ninguna sentencia lista los municipios de esas provincias.
- `provinceDetail(code)` abre una provincia: la devuelve con todos sus
  municipios, también en dos sentencias. Ninguno de los dos detalles tiene
  endpoint: el selector provincial lee la proyección de sus municipios y la
  página del mantenimiento es parcial y no equivale al detalle.

En ambos detalles una lista vacía significa que no hay hijos, nunca que se
omitiera la consulta. Ninguno de los dos tiene endpoint ni caso de uso: no
delimita una transacción propia y ninguna clase de `main/` los llama. Solo los
llaman las pruebas, `CatalogServiceImplTest` con un doble del repositorio y
`CatalogIntegrationTest` dentro de su transacción de prueba.

## Escrituras, bloqueos y errores

Cada edición bloquea antes su fila: el DAO la busca por clave primaria o, para municipios, por INE e identificador opcional
en modo `PESSIMISTIC_WRITE`, y el SQL es un `SELECT ... FOR UPDATE` sobre una
sola tabla, sin `JOIN`, de modo que las asociaciones diferidas no amplían el
bloqueo. Las altas usan `persist`, las ediciones modifican la entidad bloqueada
y las bajas son sentencias `DELETE` de JPQL que devuelven las filas afectadas.
Altas y ediciones se vuelcan con `flush()` antes de devolver, y las bajas se
ejecutan de inmediato: la base de datos responde dentro de la operación y el
error se traduce antes de salir de la persistencia, no al confirmar.

La integridad referencial decide las bajas ordinarias. Si falta el identificador municipal, se bloquea la selección por INE para comprobar que es inequívoca. La baja excepcional de la última capital sí los toma (ADR-10 de
[Decisiones del backend](ADR.md)): bloquea primero la provincia, como la edición de una
provincia, y después el municipio; lee los hechos en una sentencia, retira
la capital volcándola antes de la baja —la clave ajena exige ese orden— y
elimina el municipio, todo dentro de una misma transacción.

Después de un error de restricción la petición termina y su transacción se
deshace. No se sigue trabajando en esa transacción: Hibernate reintentaría un
alta fallida en el siguiente volcado.

La traducción de errores de base de datos se configura en
`back/src/main/java/es/transporteslevante/infrastructure/config/DataAccessConfig.java`,
que registra un `SQLExceptionTranslator` con el `DataSource`. Spring Boot lo
instala en el dialecto JPA para Hibernate y lo comparten JDBC y JPA. Sin él, la
traducción solo atiende al tipo de excepción de Hibernate, que devuelve la misma
para un código duplicado (1062) y para un registro referenciado (1451): ambos
devolverían el mismo 409. Con él se conservan los errores del contrato: 409 con
un `detail` distinto para duplicados y para referencias. La espera de bloqueo
agotada (1205) ya llega como conflicto: Hibernate la convierte en una excepción
propia de bloqueo.

## Catálogo territorial

El módulo `logistics` usa MariaDB a través de JPA para el catálogo. Flyway administra el esquema. Las migraciones en `back/src/main/resources/db/migration/` crean las tablas, cargan los códigos INE peninsulares y asignan las cuatro zonas con sus centros y las capitales de provincia. El resto de datos territoriales se excluye según el ADR-04 de [Decisiones del backend](ADR.md). Las migraciones contienen los datos de carga y se aplican sin descargas al arrancar. Mientras todas las bases sean desechables, una migración ya integrada se edita en sitio y quien tenga la versión anterior recrea su base (ADR-14 de [Decisiones del backend](ADR.md)).

Las claves foráneas preservan las relaciones entre comunidades, provincias y municipios, y bloquean bajas de registros con referencias. La clave foránea de la capital incluye el código de la provincia para garantizar su pertenencia.

La carga incluye 15 comunidades, 47 provincias y 7.975 municipios. Las 47 parejas
capital/zona y los cuatro centros logísticos se contrastan en
`back/src/test/java/es/transporteslevante/modules/logistics/CatalogIntegrationTest.java`
con la tabla del enunciado (`fuentes/enunciado/enunciado-transporte.pdf`, página 17).
La búsqueda convierte el código ASCII municipal a `utf8mb4` al compararlo con
texto Unicode, sin cambiar el almacenamiento ni el orden de los códigos. Esa
conversión no se puede expresar en JPQL, así que el listado paginado de
municipios y su recuento son una consulta nativa de dos sentencias. La búsqueda
usa `LIKE ... ESCAPE '!'` y escapa `!`, `%` y `_`, de modo que no admite
comodines.

La conexión se configura con `SPRING_DATASOURCE_URL`, `SPRING_DATASOURCE_USERNAME` y `SPRING_DATASOURCE_PASSWORD`. Los valores predeterminados de URL y usuario se declaran en `back/src/main/resources/application.properties`.

La sesión de persistencia no se mantiene abierta durante la respuesta
(`spring.jpa.open-in-view=false`, que se desprende del ADR-08 de
[Decisiones del backend](ADR.md)): una lectura diferida fuera de la transacción
falla en lugar de consultar la base al escribir la respuesta.

Para ejecutar las pruebas de integración del catálogo con `mvn -f back/pom.xml test`, usa una base MariaDB desechable y configura `TERRITORIAL_DB_TEST_URL`, `TERRITORIAL_DB_TEST_USER` y `TERRITORIAL_DB_TEST_PASSWORD`. Las tres clases de integración comparten configuración desde `back/src/test/java/es/transporteslevante/modules/logistics/CatalogTestDatabase.java`: `CatalogIntegrationTest` ejecuta cada prueba dentro de una transacción que se deshace, y `CatalogCommitIntegrationTest`, sin transacción de prueba, deja que cada petición confirme la suya; y `CatalogDevProfileIntegrationTest`,
  con el perfil de desarrollo, dentro de una transacción que se deshace. Las
  tres acortan la espera de bloqueo del servidor y, como cada clase declara su propio método de propiedades dinámicas, Spring arranca un contexto por clase. Véase [Calidad y pruebas](../comun/calidad.md).

Flyway migra la base al arrancar las pruebas. Se puede repetir el comando sobre
la misma base para verificar los checksums sin recargar datos. Sin la URL de
pruebas, las clases de integración se omiten: un build correcto en ese caso no
demuestra ni la carga ni el CRUD sobre MariaDB.

## Integridad e históricos

La especificación prevé persistir también tramos, categorías, clientes, trabajadores, carritos, pedidos, expediciones, bultos, rutas contratadas, eventos de seguimiento y movimientos económicos.

Los datos contractuales de una expedición son históricos: ruta, kilómetros, duración, medio, categoría, tarifa y precio aplicados no se recalculan con cambios del catálogo. Las referencias geográficas se conservan por código de municipio.

Las restricciones clave incluyen identificadores comerciales únicos, cobros bancarios no duplicados, cantidades y medidas positivas, orden único de tramos por expedición y ausencia de tramos bidireccionales duplicados. Las actualizaciones concurrentes de pedidos deben reevaluar sus invariantes antes de persistir cambios.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 14.
