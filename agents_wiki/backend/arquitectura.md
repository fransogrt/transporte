---
description: Estructura vigente del backend como monolito modular con Spring Boot y Spring Modulith, y sus límites de responsabilidad.
---

# Arquitectura del backend

El backend (`back/`) es un proyecto Maven con Java 25, groupId y paquete base `es.transporteslevante` y artifactId `transporte`, construido sobre Spring Boot 4.2.0 y Spring Modulith 2.2.0. Sus dependencias, declaradas en `back/pom.xml`, son web, JPA, MariaDB, Flyway con su módulo `flyway-mysql`, Security y Modulith. La clase de arranque es `back/src/main/java/es/transporteslevante/TransporteApplication.java`.

Según ADR-03 de [Decisiones del backend](ADR.md), la organización es un monolito modular: un único despliegue con límites explícitos entre módulos de negocio. Sus módulos iniciales son:

- **Identidad** (`modules/identity`): clientes, trabajadores, credenciales, claves API y permisos.
- **Red logística** (`modules/logistics`): geografía, zonas, tramos, rutas, categorías, tarifas y cotización.
- **Ventas** (`modules/sales`): carrito, pedidos, expediciones, cobros, seguimiento, factura emitida y albaranes.
- **Contabilidad** (`modules/accounting`): facturas recibidas, pagos salientes y consultas contables.

Ventas puede consultar identidad y red logística; contabilidad puede consultar datos económicos de ventas. Los módulos intercambian identificadores y contratos públicos, no entidades de persistencia ni acceso directo a repositorios o tablas de otro módulo. Esas relaciones están previstas por la especificación y todavía sin reglas verificadas: el grafo `allowedDependencies` queda pendiente de definir.

## Organización vigente

- El contenedor físico `modules/` agrupa los cuatro módulos y no es un módulo. `back/src/main/resources/application.properties` fija `spring.modulith.detection-strategy=explicitly-annotated`, de modo que solo los paquetes anotados con `@ApplicationModule` se descubren como módulos; cada `package-info.java` de módulo declara su identificador corto (`identity`, `logistics`, `sales`, `accounting`).
- Cada módulo expone en su paquete base un contrato público vacío (`IdentityExternal`, `LogisticsExternal`, `SalesExternal`, `AccountingExternal`) y un paquete `dto/` público declarado con `@NamedInterface("dto")` en su `package-info.java`, reservado al intercambio entre módulos. Aún no hay DTO: los paquetes solo contienen su declaración.
- Cada módulo conserva sus detalles en `internal/`, que incluye espacios para `controller`, `usecase`, `domain` y `persistence`. En el catálogo territorial, `domain/model/` contiene los modelos y sus tipos de valor y validación, `domain/service/` el servicio, `domain/exception/` las excepciones y `domain/dto/` los records de respuesta, cada uno en su propio archivo. Estos DTO son internos y distintos del paquete público `dto/` de intercambio entre módulos (ADR-06 de [Decisiones del backend](ADR.md)).
- Dentro de `internal/controller/`, el controlador conserva las rutas HTTP, `dto/` contiene `CatalogRequest` como utilidad de lectura y validación de entradas y `handler/` contiene el manejador de errores. `CatalogRequest` trabaja con cuerpos `Map`; no es un record de datos. Estos paquetes son internos y distintos de los DTO de respuesta de `domain/dto/` y del `dto/` público del módulo (ADR-07 de [Decisiones del backend](ADR.md)).
- En el catálogo territorial, `internal/persistence/repository/` contiene `CatalogRepository`, que ejecuta las consultas JDBC y sus mapeos. `internal/persistence/dao/` está reservada mediante `.gitkeep`, sin implementación ni uso (ADR-08 de [Decisiones del backend](ADR.md)).
- `infrastructure/config/`, `infrastructure/security/` y `shared/` están reservadas sin contenido ni reglas de dependencia. La seguridad permanece con los valores predeterminados de Spring Security (ADR-02 de [Decisiones del backend](ADR.md)).

## Verificación de los límites

`back/src/test/java/es/transporteslevante/ModulithArchitectureTest.java` comprueba, sin arrancar contexto de Spring ni conectar base de datos: que el descubrimiento produce exactamente los cuatro módulos, que cada uno se asocia a su paquete bajo `modules/`, que los contratos públicos pertenecen a su módulo y que cada paquete `dto` está reconocido como interfaz nombrada. Además ejecuta `verify()` de Modulith, que cubre los límites generales (ciclos entre módulos y accesos a paquetes internos). La verificación no cubre reglas del grafo de dependencias, de capas ni de infraestructura porque no están configuradas; véase [Calidad y pruebas](../comun/calidad.md).

Los controladores adaptan HTTP; los casos de uso coordinan una intención y sus permisos; el dominio protege invariantes; y los adaptadores implementan persistencia e integraciones. Esta dirección de diseño orientará el contenido de los espacios reservados al implementar negocio, y deberá validarse entonces.

## Conceptos para interpretar el diseño

Un monolito modular conserva una unidad de despliegue y separa responsabilidades dentro de ella. No equivale a microservicios: sus contratos internos pueden invocarse directamente sin comunicación de red. Tampoco equivale a un módulo JPMS con `module-info.java`.

Los paquetes expresan los límites, pero una clase `public` puede ser accesible desde otro paquete aunque esté bajo `internal`. Las pruebas de arquitectura deben comprobar las restricciones deseadas. Spring Modulith deriva un modelo de módulos del código: primero hay que comprobar que descubre los módulos correctos y después verificar sus límites, como hace la prueba citada. Una interfaz nombrada puede abrir un paquete de contratos; no se presupone que todo subpaquete sea público.

La inyección por constructor hace explícitos los colaboradores y facilita sustituir adaptadores en pruebas. La inversión de dependencias permite que el núcleo defina contratos y que los detalles técnicos los implementen. Estos principios se solapan con arquitectura hexagonal, limpia y de cebolla: no representan tres arquitecturas adicionales adoptadas por el proyecto.

## Modelos, contratos e invariantes

El DTO transporta datos; el modelo protege reglas del negocio. Un value object representa un concepto por su valor y puede comprobar sus invariantes al construirse. Su inmutabilidad debe incluir los objetos que contiene: un record con una colección mutable no es profundamente inmutable por sí solo.

En el catálogo territorial, los modelos Java de `back/src/main/java/es/transporteslevante/modules/logistics/internal/domain/model/` conservan la identidad INE y protegen el alcance peninsular y las relaciones de pertenencia. `domain/service/CatalogService` coordina las transacciones y comprueba la existencia de las referencias; conserva sus dependencias de Spring y del repositorio de persistencia. El adaptador JDBC reconstruye los modelos al editar, mientras que las consultas devuelven DTO internos con los datos que requiere el contrato HTTP.

La validación de una petición y la protección del dominio son complementarias. Jakarta Validation se ejecuta cuando se invoca un validador o la integración correspondiente del framework; anotar un tipo no hace que toda construcción con `new` sea validada. Las invariantes del dominio deben proteger también entradas que no pasan por HTTP.

Un caso de uso coordina un flujo; las entidades y los servicios de dominio expresan las reglas que les corresponden. Los apuntes aconsejan extraer la lógica compartida en lugar de encadenar casos de uso. La distribución concreta entre servicios y modelos, y las reglas de dependencias de capas, requieren concretarse al implementar: esta síntesis no acredita restricciones ejecutables.

## Referencias de conocimiento

- [Monolito modular y Spring Modulith](https://cesguiro.es/doku.php/clase/daw/dws/modulith), nota local `Java - Monolito Modular y Spring Modulith`.
- [Validación e invariantes](https://cesguiro.es/doku.php/clase/daw/dws/validacion), notas locales `Java - Value Objects` y `Java - Validacion de Entrada`.
- Notas locales `Java - Arquitectura por Capas`, `Java - Arquitectura Hexagonal`, `Java - Arquitectura Limpia` y `Java - Arquitectura de Cebolla`.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 12 y 13.
