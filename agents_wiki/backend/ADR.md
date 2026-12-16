---
description: Decisiones sobre módulos y carpetas internas, contrato HTTP, seguridad y catálogo territorial del backend.
---

# Decisiones del backend

## ADR-01 · El archivo OpenAPI es la fuente de verdad del contrato HTTP

**Contexto:** Angular y el backend necesitan acordar operaciones, entradas, respuestas y errores antes de implementar. Los apuntes de API First permiten definir el contrato en una interfaz Java anotada o en un documento independiente.
**Decisión:** Diseñar y revisar el contrato HTTP en un archivo OpenAPI YAML antes de implementar. El backend debe ajustarse a ese documento; Swagger UI sirve para mostrarlo y explorarlo. La decisión fue confirmada por el usuario el 10 de diciembre de 2026.
**Alternativas descartadas:** Mantener una interfaz Java anotada como fuente principal del contrato, o editar manualmente dos contratos paralelos: se prioriza una especificación independiente del lenguaje y se evita su divergencia.
**Consecuencias:** Los cambios de interfaz requieren revisar la especificación y comprobar la conformidad de la implementación. El contrato de mantenimiento territorial utiliza OpenAPI 3.1 y está en `back/openapi/territorial-catalog.yaml`. Sus pruebas usan Swagger Parser para validar el documento y NetworkNT con JSON Schema 2020-12 para comprobar las respuestas HTTP ejercitadas; no se genera código ni se acredita compatibilidad entre versiones.

## ADR-02 · Usar Spring Security como enfoque de seguridad

**Contexto:** Los apuntes incluyen un ejemplo docente de autenticación con tokens opacos y un contexto propio basado en `ThreadLocal`. Incorporarlo literalmente introduciría una infraestructura de seguridad propia.
**Decisión:** Mantener Spring Security como enfoque del backend, según lo confirmado por el usuario. Aprovechar los conceptos de autenticación, autorización y aislamiento de identidad sin adoptar el contexto artesanal del ejemplo.
**Alternativas descartadas:** Convertir el filtro y el `SecurityContext` propios de los apuntes en la implementación del proyecto.
**Consecuencias:** El formato de token, su transporte, la renovación y la revocación requieren decisiones específicas posteriores. No se dan por implementados ni se elige JWT frente a tokens opacos por esta decisión.

## ADR-03 · El backend se organiza como monolito modular con cuatro módulos bajo modules/

**Contexto:** Los ámbitos de identidad, red logística, ventas y contabilidad necesitan límites de responsabilidad dentro de un único backend. La especificación plantea un monolito modular y los apuntes describen cómo Spring Modulith deriva un modelo de módulos del código y verifica sus límites.
**Decisión:** Usar Spring Boot y Spring Modulith, con cuatro módulos lógicos planos declarados explícitamente bajo el contenedor físico `modules/`. Cada módulo expone un contrato vacío y un paquete dto nombrado para intercambio entre módulos y conserva sus detalles en `internal`. Se reservan espacios técnicos para configuración, seguridad y elementos compartidos. Confirmada sobre Java 25, Spring Boot 4.2.0 y Spring Modulith 2.2.0.
**Alternativas descartadas:** Situar los módulos al nivel raíz en vez de bajo `modules/`, organizar el backend únicamente en capas técnicas globales y exigir en esta entrega el arranque sin base de datos. Se descartaron en la entrevista de diseño.
**Consecuencias:** La organización distingue módulos y contratos de sus detalles internos. El catálogo territorial de `logistics` organiza su implementación según ADR-06, ADR-07, ADR-08 y ADR-09; los otros módulos conservan espacios internos reservados. Una prueba verifica el descubrimiento exacto, la pertenencia de los contratos y los límites generales sin arrancar contexto ni conectar base de datos. No garantiza un grafo específico ni restricciones de infraestructura, que quedan pendientes; las reglas de capas del catálogo las verifica la prueba de ArchUnit citada en el ADR-09. La configuración de base de datos se describe en [Persistencia](persistencia.md).

## ADR-04 · El catálogo territorial contiene solo territorios peninsulares

**Contexto:** La fuente INE incluye las islas y las ciudades autónomas. La aplicación limita los envíos a la península.
**Decisión:** El catálogo de mantenimiento adopta ese mismo ámbito geográfico.
**Alternativas descartadas:** Conservar el catálogo nacional y dejar sin zona los territorios extrapeninsulares.
**Consecuencias:** Flyway carga los registros peninsulares y la API rechaza las altas de Illes Balears, Canarias, Ceuta y Melilla y de sus entradas provinciales y municipales. Las provincias cargadas tienen zona y capital.

## ADR-05 · El selector obtiene la lista provincial completa en una llamada

**Contexto:** El selector necesita todos los municipios de la provincia elegida;
el mantenimiento pagina en bloques de hasta 100. La carga versionada contiene
7.975 municipios, con un máximo provincial de 371.
**Decisión:** Ofrecer una consulta provincial completa con provincia obligatoria
en la ruta, sin búsqueda, paginación ni truncado y con orden ascendente por código.
El usuario eligió una respuesta provincial frente a recorrer las páginas existentes.
**Alternativas descartadas:** Concatenar páginas de mantenimiento, que requiere
varias peticiones y puede sufrir desplazamientos entre páginas si cambia el
catálogo; ampliar el tamaño global de página o descargar el catálogo nacional,
que amplía innecesariamente el alcance de la lectura.
**Consecuencias:** El mantenimiento conserva su contrato. El selector obtiene
solo una provincia mediante una consulta SQL filtrada. No hay un máximo
numérico artificial: el tamaño depende de los municipios de esa provincia.
Un código inválido produce 400, una provincia inexistente 404 y una provincia
existente sin municipios un array vacío. Se mantiene la autenticación y no se
implementa el consumidor Angular ni se garantiza la vigencia posterior de la lista.

## ADR-06 · Organizar el dominio del catálogo en model, service, exception y dto

**Contexto:** La coordinación del catálogo y sus datos de respuesta necesitan una ubicación coherente dentro de los detalles internos del módulo.
**Decisión:** Situar los modelos y sus tipos de valor y validación en `internal/domain/model/`, la interfaz `CatalogService` en `internal/domain/service/` y su implementación `CatalogServiceImpl` en `internal/domain/service/impl/` (ADR-09), las excepciones `CatalogException` e `InvalidTerritory` en `internal/domain/exception/` y los records de respuesta en `internal/domain/dto/`, uno por archivo. Los módulos no reservan una carpeta `application`. El paquete público `dto/` sigue reservado al intercambio entre módulos. Estructura acordada con el usuario.
**Alternativas descartadas:** Una capa `application` separada para estas clases, los modelos sueltos en la raíz de `domain` y un contenedor común de records; se prefiere agruparlas por responsabilidad dentro de `domain`.
**Consecuencias:** Los tipos de respuesta siguen siendo internos. La implementación `CatalogServiceImpl` conserva las transacciones de Spring y su acceso al repositorio; esta organización no hace al dominio independiente de Spring o persistencia ni cambia el contrato HTTP. Las dependencias admitidas entre `controller`, `domain` y `persistence` se fijan en el ADR-09.

## ADR-07 · Separar la entrada HTTP y el manejo de errores dentro de controller

**Contexto:** La adaptación HTTP, la lectura y validación de peticiones y el manejo de errores tienen responsabilidades distintas dentro del controlador del catálogo.
**Decisión:** Situar `CatalogRequest` en `internal/controller/dto/` y `CatalogErrorHandler` en `internal/controller/handler/`, conservando `CatalogController` en `internal/controller/`. Estructura acordada con el usuario.
**Alternativas descartadas:** Mantener estas responsabilidades juntas en el paquete del controlador; se prefiere distinguir la entrada HTTP del manejo de errores mediante subpaquetes.
**Consecuencias:** `CatalogRequest` conserva sus métodos de validación y conversión sobre cuerpos `Map`; su ubicación no lo convierte en un DTO con campos. La clase y los métodos utilizados por el controlador son públicos para permitir el acceso entre paquetes, pero siguen siendo internos al módulo. El advice conserva su alcance limitado a `CatalogController`. Los DTO de respuesta permanecen en `domain/dto/` y el paquete público `dto/` sigue reservado al intercambio entre módulos.

## ADR-08 · Ubicar los repositorios en persistence/repository y reservar persistence/dao

**Contexto:** La estructura interna de persistencia necesita distinguir la ubicación del repositorio del espacio reservado para DAO.
**Decisión:** Situar `CatalogRepository` en `internal/persistence/repository/` y conservar `internal/persistence/dao/` mediante un `.gitkeep`, sin clases ni uso actual. Mantener el acceso directo con `JdbcClient` en el repositorio. Estructura y mantenimiento de JDBC acordados con el usuario.
**Alternativas descartadas:** Mantener el repositorio en la raíz de `persistence` o introducir una implementación DAO en esta reorganización; se solicita únicamente ordenar las carpetas y reservar ese espacio.
**Consecuencias:** La implementación `CatalogServiceImpl` importa el repositorio desde `persistence/repository/` y es la única clase de `domain/` que lo hace (ADR-09). Las consultas y los mapeos JDBC permanecen en el repositorio; no existe una capa DAO operativa ni cambia el comportamiento de persistencia.

## ADR-09 · El controlador consume la interfaz del servicio, su implementación vive en impl/ y solo ella accede a persistencia

**Contexto:** `CatalogController` inyectaba la clase concreta `CatalogService` y ninguna comprobación impedía que `controller` dependiera de una implementación ni que un tipo de `domain` importara `persistence` o `controller`. El servicio solo se probaba por HTTP contra MariaDB, de modo que su lógica —mezcla parcial del `PATCH`, validación de referencias y borrados sin filas afectadas— no tenía prueba unitaria.
**Decisión:** `CatalogService` es una interfaz con las operaciones del catálogo y `CatalogServiceImpl` lleva `@Service` y `@Transactional`. La raíz de `domain/service/` queda para las interfaces; las implementaciones de los servicios se agrupan en su subpaquete `impl/`. El controlador inyecta la interfaz. `back/src/test/java/es/transporteslevante/modules/logistics/CatalogArchitectureTest.java` comprueba con ArchUnit que ninguna clase de `controller/` depende de clases concretas de `domain/service/` ni de sus subpaquetes y que ningún tipo de `domain/`, salvo `CatalogServiceImpl`, depende de `persistence/` o de `controller/`. `back/src/test/java/es/transporteslevante/modules/logistics/internal/domain/service/impl/CatalogServiceImplTest.java` ejercita la implementación con un doble del repositorio, sin Spring ni base de datos. Decisiones elegidas por el usuario los días 15 y 16 de diciembre de 2026.
**Alternativas descartadas:** Mantener la clase concreta única: no protegía la separación. Mantener la implementación en el mismo paquete que la interfaz: la raíz del servicio mezclaría el contrato con sus implementaciones; se reserva para las interfaces. Declarar las transacciones en la interfaz: Spring las ignora con proxies de clase, el modo predeterminado. Un puerto de persistencia definido por el dominio con el repositorio como adaptador, o hexagonal completo con casos de uso en `internal/usecase/`: se descartaron en este cambio por su coste; `domain/` sigue dependiendo de `persistence/` a través de la implementación. Añadir `archunit-junit5`: la API de núcleo ya llega a través de Spring Modulith y no se toca `back/pom.xml`.
**Consecuencias:** El bean se inyecta por la interfaz y su nombre pasa a derivarse de `CatalogServiceImpl`; nada lo usa por nombre. Las anotaciones de Spring deben quedarse en la implementación, que no puede ser `final`. Las autoinvocaciones internas, como `province(code)` dentro de `updateProvince`, no atraviesan el proxy y usan la transacción del método invocante. La interfaz es interna al módulo y el contrato HTTP no cambia. El cableado del bean y las transacciones solo los acredita `back/src/test/java/es/transporteslevante/modules/logistics/CatalogIntegrationTest.java`. Las reglas importan únicamente las clases de `main`: si se relaja esa exclusión, las propias pruebas violan la segunda regla. Una segunda implementación en `impl/` que dependa de `persistence/` o de `controller/` incumple esa regla hasta que se añada a la exclusión.

## Fuentes

- Acuerdos explícitos del usuario durante la incorporación de conocimientos de la bóveda.
- Especificación unificada del proyecto, apartados 12 y 13, y entrevista de diseño registrada antes de la implementación.
- [Monolito modular y Spring Modulith — cesguiro.es](https://cesguiro.es/doku.php/clase/daw/dws/modulith).
- [API First — cesguiro.es](https://cesguiro.es/doku.php/clase/daw/dws/api_first).
- Notas de origen: `Java/Java - API First.md` y `Java/Java - Login con Tokens.md`, en `1 - Apuntes/` de la bóveda local.
