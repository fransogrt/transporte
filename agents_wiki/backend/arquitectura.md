---
description: Estructura de carpetas del backend modular, responsabilidades de controller, application, domain y persistence, y límites entre módulos.
---

# Arquitectura del backend

El backend (`back/`) es un proyecto Maven con Java 25, groupId y paquete base `es.transporteslevante` y artifactId `transporte`, construido sobre Spring Boot 4.2.0 y Spring Modulith 2.2.0. Sus dependencias, declaradas en `back/pom.xml`, son web, JPA, MariaDB, Flyway con su módulo `flyway-mysql`, Security y Modulith. La clase de arranque es `back/src/main/java/es/transporteslevante/TransporteApplication.java`.

Según ADR-03 de [Decisiones del backend](ADR.md), la organización es un monolito modular: un único despliegue con límites explícitos entre módulos de negocio. Sus módulos iniciales son:

- **Identidad** (`modules/identity`): clientes, trabajadores, credenciales, claves API y permisos.
- **Red logística** (`modules/logistics`): geografía, zonas, tramos, rutas, categorías, tarifas y cotización.
- **Ventas** (`modules/sales`): carrito, pedidos, expediciones, cobros, seguimiento, factura emitida y albaranes.
- **Contabilidad** (`modules/accounting`): facturas recibidas, pagos salientes y consultas contables.

Ventas puede consultar identidad y red logística; contabilidad puede consultar datos económicos de ventas. Los módulos intercambian identificadores y contratos públicos, no entidades de persistencia ni acceso directo a repositorios o tablas de otro módulo. Esas relaciones están previstas por la especificación y todavía sin reglas verificadas: el grafo `allowedDependencies` queda pendiente de definir.

## Organización de carpetas

La raíz Java es `back/src/main/java/es/transporteslevante/`. `modules/`
agrupa los cuatro módulos de negocio; `infrastructure/config/` contiene la
traducción de errores de base de datos (`DataAccessConfig`). En
`infrastructure/security/` vive la configuración del perfil de desarrollo
(`DevCatalogSecurityConfig`), la única excepción a la seguridad predeterminada
de Spring Security (ADR-11 de [Decisiones del backend](ADR.md)); `shared/` sigue siendo un espacio
técnico reservado mediante `.gitkeep`.

### Contratos públicos y detalles internos

`modules/` es un contenedor físico, no un módulo. La propiedad
`spring.modulith.detection-strategy=explicitly-annotated`, en
`back/src/main/resources/application.properties`, limita el descubrimiento
a los paquetes con `@ApplicationModule`.

Cada módulo expone un contrato `*External` vacío en su paquete base y un
`dto/` público declarado con `@NamedInterface("dto")`, todavía sin tipos de
datos. Este último se reserva al intercambio entre módulos. La implementación
queda bajo `internal/`; sus subpaquetes no son interfaces públicas de Modulith.

### Organización interna

El catálogo territorial de `modules/logistics/` materializa la siguiente
distribución por responsabilidad, acordada en ADR-06, ADR-07, ADR-08 y ADR-09 de
[Decisiones del backend](ADR.md). Las rutas de la tabla parten de
`back/src/main/java/es/transporteslevante/modules/logistics/internal/`.

| Carpeta | Responsabilidad vigente |
|---------|------------------------|
| `controller/` | Adaptación HTTP: valida la entrada y llama a los casos de uso. |
| `controller/dto/` | Lectura, conversión y validación de entradas HTTP. |
| `controller/handler/` | Conversión de excepciones a respuestas de error HTTP. |
| `application/usecase/` | Casos de uso, uno por operación HTTP del catálogo: clases concretas con un único `execute`, que llama a `CatalogService` y delimita la transacción de la operación. |
| `domain/model/` | Territorios (`AutonomousCommunity`, `Province` y `Municipality`) y `LogisticZone`, que protegen sus invariantes, y `DeletionStatus`, que dice si un territorio se puede borrar y con qué motivo. |
| `domain/model/ref/` | Referencias ligeras de identidad y nombre: `ProvinceRef` y `MunicipalityRef`. |
| `domain/model/value/` | Tipos de valor y validación: `IneCode`, `TerritorialName` y `MunicipalityOrder`, la ordenación admitida del listado municipal. |
| `domain/service/` | Interfaz `CatalogService` con las operaciones del catálogo. |
| `domain/service/impl/` | Implementación `CatalogServiceImpl`, que coordina operaciones y referencias. No delimita transacciones. |
| `domain/exception/` | Excepciones del catálogo y de validación territorial, con el tipo de rechazo que corresponde: inválido, inexistente o conflicto. |
| `domain/dto/` | Records de datos internos: los de respuesta, uno por archivo, y los detalles por nivel `CommunityDetail` y `ProvinceDetail`. |
| `persistence/repository/` | `CatalogRepository`: llama a los DAO, combina sus resultados y los convierte a modelos de dominio o a records de respuesta; solo entrega sin convertir la proyección de los hechos de eliminación de un municipio. No contiene consultas ni usa JPA. |
| `persistence/repository/entity/` | Entidades JPA del catálogo, separadas del dominio. |
| `persistence/repository/view/` | Proyecciones de lectura: las de detalle, construidas por JPQL, y los listados con recuento y capacidad de baja; el de municipios, desde SQL nativo. |
| `persistence/dao/` | Un DAO por tabla (`CommunityDao`, `ProvinceDao`, `MunicipalityDao` y `ZoneDao`): consultas y, salvo las zonas, bloqueos y escrituras. Es el único lugar con `EntityManager`, JPQL y SQL nativo. |

`identity`, `sales` y `accounting` mantienen únicamente los espacios
`internal/controller/`, `internal/domain/`, `internal/persistence/` e
`internal/application/usecase/` con `.gitkeep`; todavía no tienen la
implementación ni los subpaquetes del catálogo territorial.

### Entrada, salida y flujo del catálogo

Hay tres ubicaciones distintas relacionadas con los datos:

- `controller/dto/` pertenece a la entrada HTTP. Su clase `CatalogRequest`
  es una utilidad de validación y conversión sobre cuerpos `Map`, no un DTO
  con campos.
- `domain/dto/` contiene los records de datos del catálogo: los usados como
  respuesta y los detalles por nivel; son internos al módulo.
- El `dto/` situado junto a `internal/` es el contrato público reservado
  para intercambio entre módulos.

El flujo implementado es **controlador → caso de uso → interfaz `CatalogService`
→ `CatalogServiceImpl` → repositorio → DAO → MariaDB**. El controlador solo
conoce los casos de uso y cada caso de uso solo la interfaz del servicio
(ADR-09 de [Decisiones del backend](ADR.md)). Cada caso de uso delimita la
transacción de su operación: de solo lectura en las consultas y de lectura y
escritura en los cambios. `@Transactional` no aparece en ninguna otra clase de
la aplicación. La implementación conserva su dependencia del repositorio.
El repositorio no contiene consultas: llama a los DAO de `persistence/dao/`,
que son quienes usan JPA (ADR-08 de [Decisiones del backend](ADR.md)).
`communityDetail` y `provinceDetail` no tienen endpoint ni caso de uso. El
manejador de errores HTTP está limitado al controlador del
catálogo mediante `@RestControllerAdvice`.

Esta organización no supone un dominio independiente de Spring o persistencia:
`CatalogServiceImpl` es la única clase de `domain/` que depende de `persistence/`.
El dominio sí es independiente de JPA: las entidades viven en
`persistence/repository/entity/` y los modelos de negocio no llevan anotaciones de
persistencia (ADR-08 de [Decisiones del backend](ADR.md)). El catálogo no usa
repositorios de Spring Data. Véase [Persistencia](persistencia.md).

## Verificación de los límites

`back/src/test/java/es/transporteslevante/ModulithArchitectureTest.java` comprueba, sin arrancar contexto de Spring ni conectar base de datos: que el descubrimiento produce exactamente los cuatro módulos, que cada uno se asocia a su paquete bajo `modules/`, que los contratos públicos pertenecen a su módulo y que cada paquete `dto` está reconocido como interfaz nombrada. Además ejecuta `verify()` de Modulith, que cubre los límites generales (ciclos entre módulos y accesos a paquetes internos). Esa verificación no cubre el grafo de dependencias ni restricciones de infraestructura, que no están configuradas. Las reglas de capas del catálogo las comprueba `back/src/test/java/es/transporteslevante/modules/logistics/CatalogArchitectureTest.java` con ArchUnit (ADR-09): ninguna clase de `controller/` depende de `domain/service/` ni de `persistence/`, ninguna clase de `application/usecase/` depende de la implementación del servicio, de `persistence/` o de `controller/`, ningún tipo de `domain/`, salvo `CatalogServiceImpl`, depende de `persistence/` o de `controller/`, ninguna clase fuera de `application/usecase/` lleva `@Transactional` y toda clase de `application/usecase/` lo lleva. El mismo test aplica las cuatro reglas del ADR-08: ninguna clase de `domain/`, de `controller/` o de `application/usecase/` depende de JPA ni de Hibernate, las entidades anotadas con `@Entity` solo se usan desde `persistence/`, `CatalogRepository` no depende de JPA ni de Hibernate y ninguna clase fuera de `persistence/dao/` usa `EntityManager` ni Hibernate. Qué transacción declara cada caso de uso lo fija `CatalogUseCasesTest`, en `internal/application/usecase/`. Véase [Calidad y pruebas](../comun/calidad.md).

La existencia de una carpeta reservada no acredita una capa implementada.
En particular, las comprobaciones de Modulith no imponen la distribución
interna de carpetas descrita arriba: que solo los DAO hablan con JPA o con
Hibernate lo comprueba `CatalogArchitectureTest`.

## Conceptos para interpretar el diseño

Un monolito modular conserva una unidad de despliegue y separa responsabilidades dentro de ella. No equivale a microservicios: sus contratos internos pueden invocarse directamente sin comunicación de red. Tampoco equivale a un módulo JPMS con `module-info.java`.

Los paquetes expresan los límites, pero una clase `public` puede ser accesible desde otro paquete aunque esté bajo `internal`. Las pruebas de arquitectura deben comprobar las restricciones deseadas. Spring Modulith deriva un modelo de módulos del código: primero hay que comprobar que descubre los módulos correctos y después verificar sus límites, como hace la prueba citada. Una interfaz nombrada puede abrir un paquete de contratos; no se presupone que todo subpaquete sea público.

La inyección por constructor hace explícitos los colaboradores y facilita sustituir adaptadores en pruebas. La inversión de dependencias permite que el núcleo defina contratos y que los detalles técnicos los implementen. Estos principios se solapan con arquitectura hexagonal, limpia y de cebolla: no representan tres arquitecturas adicionales adoptadas por el proyecto.

## Modelos, contratos e invariantes

El DTO transporta datos; el modelo protege reglas del negocio. Un value object representa un concepto por su valor y puede comprobar sus invariantes al construirse. Su inmutabilidad debe incluir los objetos que contiene: un record con una colección mutable no es profundamente inmutable por sí solo.

En el catálogo territorial, los modelos Java de `back/src/main/java/es/transporteslevante/modules/logistics/internal/domain/model/` y sus subcarpetas `ref/` y `value/` distinguen la identidad municipal estable del código INE (ADR-13 de [Decisiones del backend](ADR.md)) y protegen el alcance peninsular y las relaciones de pertenencia. Se refieren a otros territorios con referencias ligeras de identidad y nombre, sin ciclos: una provincia conoce su comunidad, su zona y su capital opcional, y un municipio su provincia. Los detalles por nivel son records de datos de `domain/dto/`, no modelos: `CommunityDetail` reúne una comunidad con sus provincias y `ProvinceDetail` una provincia con sus municipios (ADR-06 de [Decisiones del backend](ADR.md)). `domain/service/` expone la interfaz `CatalogService`; su implementación `CatalogServiceImpl`, en `domain/service/impl/`, comprueba la existencia de las referencias y es la única clase de `domain/` que depende del repositorio de persistencia (ADR-09). Los casos de uso de `application/usecase/` llaman a esa interfaz y delimitan las transacciones. El repositorio no contiene consultas: los DAO le devuelven proyecciones, la entidad de la fila bloqueada o una referencia a una fila sin leerla, y él convierte las dos primeras en DTO internos para los listados y en modelos con sus referencias resueltas para las cabeceras y los detalles (ADR-08 de [Decisiones del backend](ADR.md)).

La validación de una petición y la protección del dominio son complementarias. Jakarta Validation se ejecuta cuando se invoca un validador o la integración correspondiente del framework; anotar un tipo no hace que toda construcción con `new` sea validada. Las invariantes del dominio deben proteger también entradas que no pasan por HTTP.

En el catálogo, cada operación HTTP tiene un caso de uso en
`application/usecase/`, que delimita su transacción; la coordinación y las
reglas compartidas están en `domain/service/` y las invariantes territoriales en
`domain/model/`. Los
apuntes aconsejan extraer la lógica compartida en lugar de encadenar casos de
uso: el catálogo la sigue, porque la lógica compartida vive en el servicio y un
caso de uso nunca llama a otro, pero es una orientación y no una restricción
ejecutable; las restricciones ejecutables son las reglas de ArchUnit de los
ADR-08 y ADR-09.

## Referencias de conocimiento

- [Monolito modular y Spring Modulith](https://cesguiro.es/doku.php/clase/daw/dws/modulith), nota local `Java - Monolito Modular y Spring Modulith`.
- [Validación e invariantes](https://cesguiro.es/doku.php/clase/daw/dws/validacion), notas locales `Java - Value Objects` y `Java - Validacion de Entrada`.
- Notas locales `Java - Arquitectura por Capas`, `Java - Arquitectura Hexagonal`, `Java - Arquitectura Limpia` y `Java - Arquitectura de Cebolla`.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 12 y 13.
