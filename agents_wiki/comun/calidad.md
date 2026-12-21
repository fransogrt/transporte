---
description: Estrategia de pruebas, verificación de contratos, ejecución en local y en CI, evidencia de cada verificación y controles de calidad del proyecto.
---

# Calidad y pruebas

La estrategia prioriza pruebas unitarias de rutas, clasificación, precios y estados; pruebas de integración para persistencia e integraciones; y pruebas de interfaz y extremo a extremo para los flujos de usuario.

Los contratos de cálculo, contratación, cancelación, mensajes y seguridad requieren pruebas específicas de tipos, literales, códigos de respuesta, orden de validación e idempotencia. En el backend existen dos pruebas de arquitectura: `back/src/test/java/es/transporteslevante/ModulithArchitectureTest.java`, que verifica el descubrimiento de módulos, los contratos expuestos y los límites generales con `verify()` de Modulith, y `back/src/test/java/es/transporteslevante/modules/logistics/CatalogArchitectureTest.java`, que verifica con ArchUnit las reglas del catálogo territorial (ADR-08 y ADR-09 de [Decisiones del backend](../backend/ADR.md)): el controlador solo conoce los casos de uso, los casos de uso solo la interfaz del servicio, solo la implementación del servicio accede a la persistencia, nada de `domain/`, de `controller/` o de `application/usecase/` depende de JPA, las entidades no salen de `persistence/`, `CatalogRepository` no depende de JPA ni de Hibernate, ninguna clase fuera de `persistence/dao/` usa `EntityManager` ni Hibernate, ninguna clase fuera de `application/usecase/` lleva `@Transactional` y toda clase de `application/usecase/` lo lleva. El grafo de dependencias entre módulos y las restricciones de infraestructura siguen sin configurar.

La fuente también propone cobertura, análisis estático, linters, aceptación, seguridad, carga y observabilidad. Cada práctica solo se considera realizada con una evidencia de ejecución; la selección de herramientas y umbrales se concretará al implementar.

## Dónde se ejecutan las pruebas

Las pruebas se ejecutan en local al desarrollar y, de forma automática, en la integración continua: cada PR hacia `develop` y cada push a `develop` lanzan el workflow CI (`.github/workflows/ci.yml`), con dos jobs independientes que aparecen como checks en la PR, `ci-backend` y `ci-frontend`. Cada job tiene un tiempo máximo, no usa secretos del repositorio y no depende de servicios externos al runner, aparte de descargar las acciones, la imagen de MariaDB y las dependencias. Ambos ejecutan código de la PR con un token de solo lectura y sin conservar credenciales. El único job que puede escribir en la PR es `ci-publicacion`, que no comprueba el repositorio y por tanto no ejecuta código de la PR (ADR-13 de [Decisiones comunes](ADR.md)).

- **`ci-backend`** instala Java 25, arranca un MariaDB desechable (`mariadb:11.8`) en el propio runner con credenciales efímeras declaradas en el workflow y ejecuta `mvn verify` en `back/` con `TERRITORIAL_DB_TEST_URL`, `TERRITORIAL_DB_TEST_USER` y `TERRITORIAL_DB_TEST_PASSWORD`. Como sin esas variables las clases de integración se omiten y el build sigue siendo correcto, un paso posterior lee los informes de Surefire y hace fallar el job si `CatalogIntegrationTest`, `CatalogCommitIntegrationTest` o `CatalogDevProfileIntegrationTest` no se ejecutaron completas.
- **`ci-frontend`** instala Node 24, admitido por Angular 22, y ejecuta `npm ci`, `npm run test` y `npm run build` en `web/`, con los presupuestos de tamaño de `angular.json`.

Un job en rojo puede deberse a una prueba, a la construcción o a que la base de pruebas no llegó a estar lista; el registro del job indica la causa y conserva el recuento de pruebas por clase. La operación `commit` de la skill `do-git-actions` también ejecuta `mvn verify` en local cuando el cambio toca `back/`, pero con las variables de entorno de quien commitea: sin `TERRITORIAL_DB_TEST_URL` omite la integración, así que un commit validado no la acredita y el check `ci-backend` sí. Los checks de CI no son obligatorios todavía (ADR-12 de [Decisiones comunes](ADR.md)); quién los comprueba antes de integrar se cuenta en [Flujo Git](flujo-git.md).

## Evidencia de cada verificación

Cada ejecución deja un informe Markdown asociado al commit que comprobó, en la pestaña Artifacts de la PR (ADR-13 de [Decisiones comunes](ADR.md)). Hay dos informes independientes y ninguno sustituye al otro:

- **`informe-verificacion`**: lo publica la skill `do-git-actions` al abrir o actualizar la PR, desde la máquina de quien desarrolla. `commit` conserva sus resultados asociados al SHA que comprobó; al publicar se reutilizan los que siguen describiendo el árbol actual, porque las rutas de su comprobación no cambiaron, y se ejecutan los demás sobre todos los archivos de la PR, una vez publicada la rama. Un resultado fallido no se reutiliza: se repite. El informe da el estado real de cada comprobación (`PASS`, `FAIL`, `PENDING`, `BLOCKED`, `NOT_CONFIGURED` o `NOT_APPLICABLE`), su comando, su duración y su recuento cuando existe, y señala qué resultados están reutilizados.
- **`informe-verificacion-ci`**: lo genera el job `ci-informe` con el resultado real de `ci-backend` y `ci-frontend`, incluidos los fallos, el estado de la integración y el enlace a la ejecución, y lo publica en la PR el job `ci-publicacion`. En una PR, Actions prueba un merge sintético de la cabecera sobre `develop`; el informe lo indica junto al commit de la cabecera.

Solo `PASS` y `FAIL` acreditan una comprobación ejecutada. Si no se ejecutó ninguna y no hay capturas, no se publica un informe vacío. Un informe acredita lo que acredita quien lo publica: el de CI se genera fuera de la máquina de quien desarrolla y el local refleja su entorno, por ejemplo cuando la integración quedó omitida por falta de base de datos. Las capturas de antes y después de un cambio visual se adjuntan al informe del agente solo con la extensión `gh-pr-artifact` instalada; sin ella el informe se publica sin adjuntos y lo advierte. Un fallo al publicar se informa como advertencia: en CI el informe queda como artefacto descargable de la ejecución y nunca cambia el resultado de las pruebas. `issue-finish` publica de nuevo el suyo en cada publicación y CI en cada ejecución, porque la lista de la PR muestra por defecto los informes de su cabecera.

## Separar qué demuestra cada prueba

- **Dominio y value objects:** probar invariantes, valores límite y rechazos con objetos reales; sin necesidad de arrancar Spring o una base de datos.
- **Casos de uso:** comprobar resultados y colaboraciones relevantes mediante contratos, usando dobles cuando permitan aislar otros módulos.
- **Frontera HTTP:** comprobar deserialización, validación de entrada, códigos de estado y estructura de errores. Una prueba unitaria del dominio no demuestra que la ruta active correctamente la validación.
- **Arquitectura:** comprobar descubrimiento de módulos, contratos expuestos y restricciones declaradas. `verify()` de Modulith no acredita reglas propias de capas, infraestructura o dependencias que no se hayan configurado; las reglas de capas declaradas se comprueban con ArchUnit.
- **Integración:** comprobar la colaboración real de los componentes incluidos. Una prueba modular con contexto reducido no equivale automáticamente a una prueba completa de la aplicación.

El manejador compartido de errores puede probar su formato de forma centralizada; las operaciones siguen necesitando evidencia de que producen los errores acordados. Se evita repetir mecánicamente todos los casos internos del dominio en cada prueba HTTP.

## Verificación del contrato OpenAPI

Según ADR-01 de [Decisiones del backend](../backend/ADR.md), la especificación es la fuente de verdad. Validar su sintaxis, revisar compatibilidad entre versiones y comprobar solicitudes y respuestas de la implementación son comprobaciones distintas. Swagger UI no sustituye ninguna de ellas.

El catálogo territorial valida su documento OpenAPI 3.1 mediante Swagger Parser
y las respuestas JSON ejercitadas mediante NetworkNT con JSON Schema 2020-12,
incluidas referencias locales, campos requeridos, tipos y propiedades adicionales.
`back/src/test/java/es/transporteslevante/modules/logistics/TerritorialContractTest.java`
ejecuta la validación del documento sin base de datos; `CatalogIntegrationTest.java`,
en la misma carpeta, aplica el contrato a las respuestas de sus flujos MockMvc con
MariaDB real y comprueba reglas de negocio, límites y restricciones SQL.
`CatalogCommitIntegrationTest.java` hace lo mismo sin transacción de prueba:
cada petición confirma su propia transacción, como en producción.
Estas pruebas se ejecutan con `mvn -f back/pom.xml test`; la integración
requiere las variables indicadas en [Persistencia](../backend/persistencia.md),
que en la integración continua define el job `ci-backend` (véase «Dónde se
ejecutan las pruebas»). No constituyen una prueba de compatibilidad entre
versiones ni validan automáticamente todas las solicitudes posibles.

`back/src/test/java/es/transporteslevante/modules/logistics/internal/domain/service/impl/CatalogServiceImplTest.java`
ejercita la implementación del servicio con un doble de `CatalogRepository`, sin
contexto de Spring ni base de datos: la mezcla parcial del `PATCH` de provincia,
la validación de referencias y su orden, los borrados sin filas afectadas, el
mapeo de los listados con su capacidad de baja y la baja excepcional de la
última capital.
`back/src/test/java/es/transporteslevante/modules/logistics/internal/application/usecase/CatalogUseCasesTest.java`
ejercita cada caso de uso con un doble de `CatalogService`, también sin Spring
ni base de datos: delega en la interfaz con los mismos argumentos, es un
componente cuyo único colaborador es el servicio y cuyo único punto de entrada
es `execute`, y fija qué transacción declara cada uno: solo lectura las
consultas y lectura y escritura los cambios. Un caso de uso nuevo sin
clasificar falla, porque la lista de casos de uso sale del paquete. Ninguna de
las dos pruebas acredita el efecto de esas transacciones en ejecución, ni el
proxy ni el contrato HTTP.

`back/src/test/java/es/transporteslevante/modules/logistics/internal/domain/model/CatalogModelsTest.java`
prueba, sin Spring ni Hibernate, las reglas de los modelos y sus referencias
ligeras.
`back/src/test/java/es/transporteslevante/modules/logistics/internal/domain/dto/CatalogDetailsTest.java`,
también sin Spring ni Hibernate, los detalles por nivel con y sin hijos.
`back/src/test/java/es/transporteslevante/modules/logistics/internal/persistence/repository/entity/CatalogPersistenceMappingTest.java`
prueba, también sin Hibernate, los mapeos entre proyecciones, entidades y
dominio, y las reglas declaradas de las entidades: tablas de Flyway,
asociaciones diferidas y sin borrado en cascada.

La integración también contrasta la respuesta provincial completa del selector
con los códigos de MariaDB en orden, sin duplicados ni municipios de otras
provincias, incluida Burgos con 371 entradas. Comprueba repetibilidad sobre el
catálogo sin modificaciones, provincias vacías o inexistentes, formatos inválidos,
autenticación y conservación de la paginación de mantenimiento.

Con `SqlCollector.java`, registrado como inspector de sentencias de Hibernate,
la integración cuenta el SQL real: listar comunidades es una sentencia que no
lee municipios; abrir una comunidad o una provincia son dos y no crecen con las
filas; y cada bloqueo es un `SELECT ... FOR UPDATE` sobre una sola tabla. Sin
transacción de prueba se comprueba además el texto de los 409 de duplicado y
de contención de bloqueo, que un alta fallida no deja rastro y que los bloqueos
se liberan con cada petición, y también que la retirada de la capital se deshace
si falla la baja excepcional de la última capital y que su contención llega como
409. La misma clase con transacción que se deshace comprueba que la ordenación
municipal es estable y que su búsqueda ignora tildes.

`back/src/test/java/es/transporteslevante/modules/logistics/CatalogDevProfileIntegrationTest.java`,
en la misma carpeta, arranca el contexto con el perfil de desarrollo y comprueba
que el catálogo se sirve sin autenticación junto con la cookie del token CSRF,
que toda escritura sin un token válido se rechaza con 403, que el resto de rutas
exige autenticación, que el servidor escucha solo en la máquina local y que los
errores del contenedor no se convierten en un reto de acceso
([Seguridad](../backend/seguridad.md)). `TerritorialContractTest`, en la misma
carpeta, comprueba que las respuestas cumplen el contrato documentado.

Las pruebas de la gestión territorial en `web/` usan el cliente HTTP de pruebas:
cubren la tabla (ordenación anunciada en cada encabezado, ayuda de una columna y
foco de su región según si su contenido se desplaza), las migas de pan, la
confirmación, el estado por territorio, la validación de rutas y las tres pantallas
con sus diálogos, incluidos sus estados de carga, error y vacío, el foco tras
eliminar, reintentar o recargar con un resultado vacío o un fallo, el foco de los
diálogos mientras envían y tras un rechazo del servidor, el título de la pestaña y el
marco del panel (sección activa centrada en la franja). No hay ninguna prueba
de extremo a extremo con la aplicación y el backend arrancados; el foco visible de los
controles se comprueba en el navegador.

**Referencias de conocimiento:** notas locales `Java - API First`, `Java - Validacion de Entrada`, `Java - Value Objects` y `Java - Monolito Modular y Spring Modulith`. Fuentes docentes: [API First](https://cesguiro.es/doku.php/clase/daw/dws/api_first), [validación](https://cesguiro.es/doku.php/clase/daw/dws/validacion) y [Modulith](https://cesguiro.es/doku.php/clase/daw/dws/modulith).

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 19.
