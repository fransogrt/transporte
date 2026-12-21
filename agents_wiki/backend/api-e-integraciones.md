---
description: Contratos HTTP, mensajería y reglas de idempotencia para sistemas externos.
---

# API e integraciones

La cotización pública calcula una expedición sin persistirla. La contratación integrada y la cancelación se autentican con clave API; una clave ausente, incorrecta o revocada se rechaza sin identificar al cliente en el cuerpo de la petición.

La contratación externa procesa las expediciones en el orden recibido y es atómica. Las validaciones deben devolver el primer motivo aplicable según el orden definido por el contrato. La cancelación repetida de un pedido ya cancelado no genera nuevos efectos.

RabbitMQ comunica cambios relevantes de pedidos, facturas y seguimiento a la empresa cliente. Los cobros recibidos del banco son idempotentes: una misma transferencia no puede crear dos cobros. Los pagos salientes solo se registran tras la confirmación del banco.

La adopción de una outbox transaccional es una mejora propuesta para publicar mensajes de forma fiable, no un requisito confirmado.

## Contrato HTTP: API First

Según ADR-01 de [Decisiones del backend](ADR.md), el archivo OpenAPI YAML es la fuente de verdad del contrato HTTP. El flujo es diseñar, revisar con los consumidores, implementar y verificar. El documento describe rutas, métodos, parámetros, cuerpos de entrada, respuestas, restricciones y errores.

OpenAPI es la especificación; Swagger UI es una herramienta para explorarla. Abrir la documentación interactiva no demuestra que la implementación cumpla el contrato. No se mantendrán manualmente una especificación y otra descripción Java independientes.

Los DTO HTTP representan los datos acordados con los clientes, no las entidades de persistencia. Entrada y salida pueden requerir tipos distintos. Su mapeo transforma representaciones y no debe ocultar decisiones de negocio. La API interna entre módulos es un contrato Java distinto: no necesita HTTP ni debe confundirse con el documento OpenAPI.

Los cambios se revisan desde el consumidor: quitar campos, cambiar tipos, hacer obligatorio un dato antes opcional o alterar códigos de respuesta puede romperlo. Los errores de formato se distinguen de los rechazos del negocio; sus códigos y estructura se acuerdan en el contrato, no se asignan mecánicamente a toda excepción.

## Catálogo territorial

El contrato de mantenimiento está en `back/openapi/territorial-catalog.yaml`.
Las comunidades y provincias se consultan completas, con filtro de comunidad
para las provincias. Los municipios se consultan con filtro de provincia,
búsqueda parcial por nombre o código y paginación desde cero: 25 elementos por
defecto y un máximo de 100. Comunidades y provincias se devuelven ordenadas por
código ascendente; el listado municipal admite `sort` (`code` o `name`) y
`order` (`asc` o `desc`), con el código como desempate siempre ascendente. Una
búsqueda sin coincidencias o una página posterior al final devuelve una lista
vacía con su total; los parámetros inválidos producen 400.

Todas las respuestas del catálogo llevan `canDelete` y `deleteBlockedReason`, el
motivo por el que no se puede borrar el territorio o `null`; comunidades y
provincias añaden `childCount`, las provincias `capitalName` y `zoneName`, y los
municipios `lastCapital` (ADR-12 de [Decisiones del backend](ADR.md)). La edición acepta
`capitalCode: null` solo mientras la provincia no tiene capital. La baja de un
municipio admite el parámetro `allowLastCapital=true` para la
[excepción de la última capital](../dominio/geografia-y-rutas.md) (ADR-10).

Para el selector se utiliza una única consulta provincial completa, según
ADR-05 de [Decisiones del backend](ADR.md). El contrato OpenAPI define
`GET /api/provinces/{code}/municipalities`: devuelve un array de municipios
ordenado por código ascendente, sin búsqueda ni paginación. La provincia es
obligatoria en la ruta y la consulta SQL siempre la filtra; no se descarga
el catálogo nacional ni se consultan todas las provincias para construir la lista.
No se fija un máximo numérico ni se trunca la respuesta: su alcance es una sola
provincia. La carga versionada tiene como máximo 371 municipios por provincia
(Burgos), frente a los 7.975 del catálogo peninsular.

Un código provincial mal formado produce 400; una provincia inexistente,
incluidas las excluidas del catálogo, produce 404; una provincia existente sin
municipios devuelve 200 y un array vacío. La lista se obtiene dentro de la
transacción de solo lectura que abre su caso de uso,
`ListProvinceMunicipalitiesUseCase`, sin concatenar
páginas: una sentencia comprueba que la provincia existe y otra devuelve sus
municipios. No se garantiza que el catálogo permanezca igual tras la respuesta.
El consumidor debe descartar respuestas de una selección provincial anterior
y mostrar un error si la carga falla, sin presentar datos antiguos como si
fueran de la provincia elegida. La aplicación Angular consume este contrato desde
`web/src/app/api/catalog/` ([datos y estado del
frontend](../frontend/datos-y-estado.md)).

La implementación en `back/src/main/java/es/transporteslevante/modules/logistics/internal/`
rechaza campos desconocidos, cuerpos vacíos y referencias inválidas. Los códigos
son texto y no se editan directamente. Cambiar `provinceCode` recalcula solo el prefijo del INE.
Las respuestas municipales incluyen `id` y `sameNameAndCode`, que señala coincidencias
de nombre e INE en todo el catálogo, no solo en la página visible. Las provincias
incluyen `capitalId` y `zoneCenterId` y las zonas identifican su centro con `centerId`. La consulta,
edición y baja de un municipio aceptan `id` junto al INE actual. Si no coinciden,
se responde 404. Si el INE se repite y se omite el identificador, se responde 409,
también al asignar una capital solo por `capitalCode`. Para elegir entre coincidencias
se envían `capitalCode` y `capitalId` juntos (ADR-13 de [Decisiones del backend](ADR.md)).
Los nombres y la búsqueda admiten hasta 200 puntos de código Unicode. El
identificador de zona acepta representaciones numéricas enteras, incluidas `1.0`
y `1e0`, sin redondear fracciones ni desbordamientos. La configuración Jackson
conserva los decimales recibidos en mapas antes de validarlos.

Los errores del catálogo usan `application/problem+json`: 400 para entradas o
referencias inválidas, 404 para recursos inexistentes y 409 para duplicados,
bajas con referencias o conflictos concurrentes. Sin el perfil de desarrollo, la
seguridad es la predeterminada de Spring, con autenticación y CSRF en las
escrituras ([seguridad](seguridad.md)); no supone que estén implementados los
permisos de trabajador. La comprobación de contrato
y sus límites se describen en [Calidad y pruebas](../comun/calidad.md).

## Comunicación e idempotencia

Una llamada síncrona espera el resultado del receptor. Publicar un mensaje desacopla parte del flujo en el tiempo, pero requiere definir qué sucede ante duplicados, fallos y reintentos. La presencia de un broker no garantiza por sí sola procesamiento exactamente una vez ni atomicidad entre guardar datos y publicar.

## Referencias de conocimiento

- [API First](https://cesguiro.es/doku.php/clase/daw/dws/api_first), sintetizado a partir de las notas locales `Java - API First`, `Java - Contrato de API`, `Java - OpenAPI` y `Java - Swagger`.
- Nota local `Java - Comunicacion entre Servicios`, para distinguir colaboración interna y mensajería.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 15 y 16.
