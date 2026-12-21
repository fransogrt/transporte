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
**Consecuencias:** El contrato de este listado completo no cambia. El selector obtiene
solo una provincia mediante una consulta SQL filtrada. No hay un máximo
numérico artificial: el tamaño depende de los municipios de esa provincia.
Un código inválido produce 400, una provincia inexistente 404 y una provincia
existente sin municipios un array vacío. La autenticación de trabajadores sigue sin existir: en el perfil `dev` la lectura
es anónima (ADR-11). El consumidor Angular ya existe: `CatalogApi.municipios()`
alimenta el selector de capital de la [gestión territorial](../frontend/experiencia.md).
No se garantiza la vigencia posterior de la lista.

## ADR-06 · Organizar el dominio del catálogo en model, service, exception y dto

**Contexto:** La coordinación del catálogo y sus datos de respuesta necesitan una ubicación coherente dentro de los detalles internos del módulo.
**Decisión:** Situar los modelos en `internal/domain/model/`, con las referencias ligeras en `model/ref/` y los tipos de valor y validación en `model/value/`; la interfaz `CatalogService` en `internal/domain/service/` y su implementación `CatalogServiceImpl` en `internal/domain/service/impl/` (ADR-09), las excepciones `CatalogException` e `InvalidTerritory` en `internal/domain/exception/` y, en `internal/domain/dto/`, los records de datos que transporta el servicio: los de respuesta, uno por archivo, y los detalles por nivel (`CommunityDetail` y `ProvinceDetail`). Los detalles son datos, no modelos: reúnen un territorio con la lista completa de sus hijos y comprueban que estos pertenecen a él, pero no protegen ninguna regla del negocio. Los módulos no reservan una carpeta `application`. El paquete público `dto/` sigue reservado al intercambio entre módulos. Estructura acordada con el usuario.
**Alternativas descartadas:** Una capa `application` separada para estas clases, los modelos sueltos en la raíz de `domain` y un contenedor común de records; se prefiere agruparlas por responsabilidad dentro de `domain`. Conservar los detalles en `model/detail/`: los presentaba como modelos del dominio cuando no protegen ninguna invariante propia.
**Consecuencias:** Los tipos de respuesta siguen siendo internos. La implementación `CatalogServiceImpl` conserva las transacciones de Spring y su acceso al repositorio; esta organización no hace al dominio independiente de Spring o persistencia ni cambia el contrato HTTP. Las dependencias admitidas entre `controller`, `domain` y `persistence` se fijan en el ADR-09.

## ADR-07 · Separar la entrada HTTP y el manejo de errores dentro de controller

**Contexto:** La adaptación HTTP, la lectura y validación de peticiones y el manejo de errores tienen responsabilidades distintas dentro del controlador del catálogo.
**Decisión:** Situar `CatalogRequest` en `internal/controller/dto/` y `CatalogErrorHandler` en `internal/controller/handler/`, conservando `CatalogController` en `internal/controller/`. Estructura acordada con el usuario.
**Alternativas descartadas:** Mantener estas responsabilidades juntas en el paquete del controlador; se prefiere distinguir la entrada HTTP del manejo de errores mediante subpaquetes.
**Consecuencias:** `CatalogRequest` conserva sus métodos de validación y conversión sobre cuerpos `Map`; su ubicación no lo convierte en un DTO con campos. La clase y los métodos utilizados por el controlador son públicos para permitir el acceso entre paquetes, pero siguen siendo internos al módulo. El advice conserva su alcance limitado a `CatalogController`. Los DTO de respuesta permanecen en `domain/dto/` y el paquete público `dto/` sigue reservado al intercambio entre módulos.

## ADR-08 · El catálogo usa JPA con entidades separadas del dominio junto al repositorio, y las consultas en DAO

**Contexto:** El catálogo necesitaba representar sus relaciones mediante objetos y permitir navegar comunidad → provincias → municipios sin cargar el árbol completo al abrir una tabla. `back/pom.xml` ya incluía Spring Data JPA, pero el repositorio accedía con `JdbcClient` y los modelos solo guardaban códigos. El esquema lo administra Flyway y no cambia. Al pasar a JPA, `CatalogRepository` reunió en una sola clase las sentencias y el uso de `EntityManager` con la composición de lecturas y el mapeo al dominio.
**Decisión:** La persistencia del catálogo usa JPA con entidades separadas, ubicadas junto al repositorio en `persistence/repository/entity/`, y proyecta cada nivel según el caso de uso con proyecciones en `persistence/repository/view/`, para evitar que el dominio dependa de Hibernate o cargue el árbol completo. Las consultas viven en DAO: `persistence/dao/` contiene uno por tabla (`CommunityDao`, `ProvinceDao`, `MunicipalityDao` y `ZoneDao`) y solo ellos usan `EntityManager`, el JPQL, el SQL nativo y la sesión de Hibernate. `CatalogRepository` los llama, combina sus resultados y los convierte a modelos de dominio o a records de respuesta. Cada DAO vuelca sus escrituras antes de devolver. Acordada con el usuario.
**Alternativas descartadas:** Anotar los modelos de negocio, que acopla el dominio a Hibernate; cargar el árbol completo, con lecturas innecesarias; dejar las listas solo en persistencia, cuando el dominio necesita detalles por nivel; mantener `JdbcClient`; y mapear la capital con las dos columnas de su clave ajena compuesta, una asociación que no puede ser diferida y obliga a leer la capital al cargar cada provincia. Conservar las sentencias en el repositorio, que mezclaba el acceso a JPA con la composición y el mapeo; un único DAO para todo el catálogo, del tamaño del repositorio; DAO que devolvieran modelos de dominio, que duplicarían el mapeo del repositorio; y trasladar entidades y proyecciones junto a los DAO, cuando el repositorio sigue siendo quien los mapea.
**Consecuencias:** Las entidades solo viven en `persistence/repository/entity/` y las proyecciones en `persistence/repository/view/`, con asociaciones diferidas y sin borrado en cascada; sus conversiones son públicas por cruzar paquetes y siguen siendo internas al módulo. `CatalogArchitectureTest` comprueba que ni `domain/` ni `controller/` dependen de JPA, que las entidades no salen de `persistence/`, que `CatalogRepository` no depende de JPA ni de Hibernate y que ninguna clase fuera de `persistence/dao/` usa `EntityManager` ni Hibernate. Los DAO y el repositorio son beans `@Repository`, de modo que los errores de la base se traducen con los códigos del motor (`DataAccessConfig`) antes de salir de la persistencia, y así se conservan los errores HTTP del contrato. El dominio usa referencias ligeras con identidad y nombre; los detalles por nivel (`CommunityDetail`, `ProvinceDetail`) son records de datos de `domain/dto/` (ADR-06) y una lista vacía significa que no hay hijos. Los listados son proyecciones y abrir una comunidad o una provincia son dos sentencias, sin consultas por fila. Las escrituras se vuelcan dentro de la operación. La búsqueda paginada de municipios sigue siendo SQL nativa. El contrato HTTP creció con la gestión territorial: las respuestas de los listados llevan recuento y capacidad de baja (ADR-12), el listado municipal es nativo y admite ordenación, y `clearCapital` sirve a la baja excepcional (ADR-10). `CatalogService` expone `communityDetail` y `provinceDetail` sin endpoint. Véase [Persistencia](persistencia.md).

## ADR-09 · El controlador consume la interfaz del servicio, su implementación vive en impl/ y solo ella accede a persistencia

**Contexto:** `CatalogController` inyectaba la clase concreta `CatalogService` y ninguna comprobación impedía que `controller` dependiera de una implementación ni que un tipo de `domain` importara `persistence` o `controller`. El servicio solo se probaba por HTTP contra MariaDB, de modo que su lógica —mezcla parcial del `PATCH`, validación de referencias y borrados sin filas afectadas— no tenía prueba unitaria.
**Decisión:** `CatalogService` es una interfaz con las operaciones del catálogo y `CatalogServiceImpl` lleva `@Service` y `@Transactional`. La raíz de `domain/service/` queda para las interfaces; las implementaciones de los servicios se agrupan en su subpaquete `impl/`. El controlador inyecta la interfaz. `back/src/test/java/es/transporteslevante/modules/logistics/CatalogArchitectureTest.java` comprueba con ArchUnit que ninguna clase de `controller/` depende de clases concretas de `domain/service/` ni de sus subpaquetes y que ningún tipo de `domain/`, salvo `CatalogServiceImpl`, depende de `persistence/` o de `controller/`. El mismo test aplica las dos reglas del ADR-08: ninguna clase de `domain/` ni de `controller/` depende de JPA ni de Hibernate, y las entidades anotadas con `@Entity` solo se usan desde `persistence/`. `back/src/test/java/es/transporteslevante/modules/logistics/internal/domain/service/impl/CatalogServiceImplTest.java` ejercita la implementación con un doble del repositorio, sin Spring ni base de datos, y fija qué transacción declara cada operación: solo lectura las consultas y lectura y escritura los cambios, nombrados `create…`, `rename…`, `update…` o `delete…`. Decisiones elegidas por el usuario los días 15 y 16 de diciembre de 2026.
**Alternativas descartadas:** Mantener la clase concreta única: no protegía la separación. Mantener la implementación en el mismo paquete que la interfaz: la raíz del servicio mezclaría el contrato con sus implementaciones; se reserva para las interfaces. Declarar las transacciones en la interfaz: Spring las ignora con proxies de clase, el modo predeterminado. Un puerto de persistencia definido por el dominio con el repositorio como adaptador, o hexagonal completo con casos de uso en `internal/usecase/`: se descartaron en este cambio por su coste; `domain/` sigue dependiendo de `persistence/` a través de la implementación. Añadir `archunit-junit5`: la API de núcleo ya llega a través de Spring Modulith y no se toca `back/pom.xml`.
**Consecuencias:** El bean se inyecta por la interfaz y su nombre pasa a derivarse de `CatalogServiceImpl`; nada lo usa por nombre. Las anotaciones de Spring deben quedarse en la implementación, que no puede ser `final`. Una autoinvocación interna no atraviesa el proxy y usa la transacción del método invocante. La interfaz es interna al módulo. `deleteMunicipality(code, allowLastCapital)` es de lectura y escritura y el privado `deleteLastCapital` corre con la transacción del invocante (ADR-10). El cableado del bean y las transacciones los acreditan `back/src/test/java/es/transporteslevante/modules/logistics/CatalogIntegrationTest.java`, que ejecuta cada prueba dentro de una transacción que se deshace, y `CatalogCommitIntegrationTest.java`, en la misma carpeta, donde cada petición confirma la suya y se comprueba el commit y la liberación de los bloqueos. Las reglas importan únicamente las clases de `main`: si se relaja esa exclusión, las propias pruebas violan la segunda regla. Una segunda implementación en `impl/` que dependa de `persistence/` o de `controller/` incumple esa regla hasta que se añada a la exclusión.

## ADR-10 · La eliminación de la última capital es excepcional y transaccional

**Contexto:** La clave ajena de la capital y el centro de zona impiden borrar esos municipios, y la edición no permite retirar una capital. Sin una vía concreta, una provincia cuya capital fuera su último municipio no podría quedar vacía.
**Decisión:** `DELETE /api/municipalities/{code}?allowLastCapital=true` activa la baja excepcional. En una sola transacción de lectura y escritura bloquea primero la provincia, como hace `updateProvince`, y después el municipio; lee los hechos en una sentencia y, solo si es capital, el último municipio y no centro de zona, retira la capital y elimina el municipio. Si ya no se cumple, se aplican las reglas ordinarias y se responde 409 con el motivo.
**Alternativas descartadas:** El borrado en cascada, que eliminaría datos sin control; permitir `capitalCode: null` en la edición, que dejaría retirar capitales libremente; y retirar la capital y borrar el municipio en dos peticiones desde la interfaz, que deja una provincia sin capital si falla la segunda.
**Consecuencias:** La respuesta del municipio lleva `lastCapital` para que la interfaz pida una confirmación expresa. Un fallo en la baja deshace la retirada de la capital y la contención de bloqueo llega como 409. `ProvinceEntity.clearCapital()` solo existe para esta vía. La baja ordinaria no toma bloqueos: la decide la integridad referencial de la base, con un 409 que no explica el motivo; por eso el motivo viaja en cada respuesta (ADR-12).

## ADR-11 · El acceso anónimo al catálogo se limita al perfil de desarrollo local

**Contexto:** No existe la autenticación de trabajadores (ADR-02) y la SPA necesita ejercitar el mantenimiento del catálogo mientras tanto.
**Decisión:** `DevCatalogSecurityConfig`, activa solo con el perfil `dev`, deja anónimas las rutas del catálogo territorial y mantiene autenticado el resto. La protección CSRF sigue activa: el token se publica en una cookie legible y la SPA lo devuelve en la cabecera del contrato. El servidor escucha únicamente en `127.0.0.1` y el perfil se activa de forma explícita ([seguridad](seguridad.md)).
**Alternativas descartadas:** Desactivar CSRF en desarrollo, que ocultaría en local un fallo que aparecería al activar la autenticación; abrir toda la API, cuando solo el catálogo necesita acceso; un CORS abierto, innecesario porque la SPA se sirve por el proxy de desarrollo; y implementar ya la autenticación definitiva.
**Consecuencias:** Sin el perfil rigen los valores predeterminados de Spring Security. El repositorio de token por cookie que usa el perfil espera por defecto la cabecera `X-XSRF-TOKEN`, no la del contrato (`X-CSRF-TOKEN`): la configuración definitiva debe conservar la cabecera del contrato. El reenvío interno a la página de error se deja sin autenticación para que un CSRF rechazado responda 403 y no 401. CI exige que se ejecute la prueba de este perfil ([Calidad y pruebas](../comun/calidad.md)).

## ADR-12 · Las respuestas del catálogo incluyen la capacidad de eliminación calculada por el servidor

**Contexto:** La interfaz tiene que ofrecer o vedar el borrado y explicarlo. Evaluarlo en el cliente duplicaría las reglas del dominio, y enterarse solo por el 409 llega tarde a quien ya ha pedido borrar.
**Decisión:** Toda respuesta del catálogo lleva `canDelete` y `deleteBlockedReason`. Los municipios añaden `lastCapital`; comunidades y provincias, `childCount`; y las provincias, `capitalName` y `zoneName`. Se calcula en la misma sentencia que el listado y se vuelve a evaluar bajo bloqueo en la baja excepcional.
**Alternativas descartadas:** Evaluarlo en la interfaz; un endpoint de comprobación por fila, que añade una petición por territorio; y no informar, dejando el motivo solo en el 409.
**Consecuencias:** El contrato gana campos obligatorios, así que un consumidor anterior debe tolerarlos. Los motivos son textos del servidor que la interfaz muestra tal cual. `canDelete` es informativo: el servidor sigue decidiendo en cada baja.

## Fuentes

- Acuerdos explícitos del usuario durante la incorporación de conocimientos de la bóveda.
- Especificación unificada del proyecto, apartados 12 y 13, y entrevista de diseño registrada antes de la implementación.
- [Monolito modular y Spring Modulith — cesguiro.es](https://cesguiro.es/doku.php/clase/daw/dws/modulith).
- [API First — cesguiro.es](https://cesguiro.es/doku.php/clase/daw/dws/api_first).
- Notas de origen: `Java/Java - API First.md` y `Java/Java - Login con Tokens.md`, en `1 - Apuntes/` de la bóveda local.
