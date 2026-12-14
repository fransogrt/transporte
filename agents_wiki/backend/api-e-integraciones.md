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

El contrato de mantenimiento está en `backend/openapi/territorial-catalog.yaml`.
Las comunidades y provincias se consultan completas, con filtro de comunidad
para las provincias. Los municipios se consultan con filtro de provincia,
búsqueda parcial por nombre o código y paginación desde cero: 25 elementos por
defecto y un máximo de 100. Todas las consultas mantienen orden ascendente por
código. Una búsqueda sin coincidencias o una página posterior al final devuelve
una lista vacía con su total; los parámetros inválidos producen 400.

La implementación en `backend/src/main/java/es/transporteslevante/modules/logistics/internal/`
rechaza campos desconocidos, cuerpos vacíos y referencias inválidas. Los códigos
son texto y no se cambian al editar; tampoco se cambia la provincia de un municipio.
Los nombres y la búsqueda admiten hasta 200 puntos de código Unicode. El
identificador de zona acepta representaciones numéricas enteras, incluidas `1.0`
y `1e0`, sin redondear fracciones ni desbordamientos. La configuración Jackson
conserva los decimales recibidos en mapas antes de validarlos.

Los errores del catálogo usan `application/problem+json`: 400 para entradas o
referencias inválidas, 404 para recursos inexistentes y 409 para duplicados,
bajas con referencias o conflictos concurrentes. La seguridad sigue siendo la
predeterminada de Spring, con autenticación y CSRF en las escrituras; no supone
que estén implementados los permisos de trabajador. La comprobación de contrato
y sus límites se describen en [Calidad y pruebas](../comun/calidad.md).

## Comunicación e idempotencia

Una llamada síncrona espera el resultado del receptor. Publicar un mensaje desacopla parte del flujo en el tiempo, pero requiere definir qué sucede ante duplicados, fallos y reintentos. La presencia de un broker no garantiza por sí sola procesamiento exactamente una vez ni atomicidad entre guardar datos y publicar.

## Referencias de conocimiento

- [API First](https://cesguiro.es/doku.php/clase/daw/dws/api_first), sintetizado a partir de las notas locales `Java - API First`, `Java - Contrato de API`, `Java - OpenAPI` y `Java - Swagger`.
- Nota local `Java - Comunicacion entre Servicios`, para distinguir colaboración interna y mensajería.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartados 15 y 16.
