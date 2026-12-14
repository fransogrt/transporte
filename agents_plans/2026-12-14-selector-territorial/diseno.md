---
description: Diseño aprobado del modal reutilizable para seleccionar comunidad, provincia y municipio mediante consultas diferidas.
sources:
  - resource: /agents_wiki/frontend/dialogos.md
    title: Patrón de diálogos del frontend
  - resource: /agents_wiki/frontend/datos-y-estado.md
    title: Consumo de datos y estado del frontend
  - resource: /agents_wiki/frontend/arquitectura.md
    title: Estructura del frontend
  - resource: /agents_wiki/frontend/experiencia.md
    title: Accesibilidad y diseño adaptable
  - resource: /agents_wiki/dominio/geografia-y-rutas.md
    title: Alcance geográfico y códigos INE
  - resource: https://github.com/fransogrt/transporte/issues/50
    title: Catálogo territorial peninsular y API de mantenimiento
  - resource: https://github.com/fransogrt/transporte/issues/59
    title: Consulta municipal para el selector territorial
---

# Modal de selección territorial

**Intención.** Crear un modal reutilizable de solo selección para elegir comunidad autónoma, provincia y municipio, sin enviar al navegador el catálogo municipal completo. La interfaz permitirá obtener un municipio y su jerarquía para una pantalla futura; no hará mantenimiento del catálogo.

**Contexto.** El frontend existente usa Angular, Angular Material, formularios reactivos y el patrón `MatDialog` con `mlt-dialogo` y servicio propio por diálogo. En `develop` aún no hay API territorial ni pantalla anfitriona del selector. La issue #50 prepara un catálogo peninsular con comunidades, provincias filtrables por comunidad y municipios paginados y filtrables por provincia; no incluye la pantalla Angular. La issue #59 deberá revisar el contrato real y resolver cómo obtener una lista provincial completa para el tercer desplegable. La integración con la API no está resuelta por este diseño.

## Alcance e interacción

- Crear un diálogo de selección y su servicio de apertura siguiendo la ubicación, los datos tipados, el título accesible, el foco y el cierre previstos en `agents_wiki/frontend/dialogos.md`. Exponer un resultado tipado con los códigos INE **como texto** y los nombres de comunidad, provincia y municipio.
- Al abrir, solicitar las comunidades disponibles. Al seleccionar una comunidad, solicitar sus provincias; al seleccionar una provincia, solicitar **solo los municipios de esa provincia**. Los tres controles serán desplegables. No solicitar el catálogo municipal nacional ni todos los niveles al entrar en la aplicación.
- Mantener deshabilitados los controles dependientes hasta elegir su nivel anterior. Cambiar comunidad borra provincia y municipio; cambiar provincia borra municipio. Las respuestas tardías de una selección anterior no deben sobrescribir las opciones de la selección vigente.
- Mostrar carga, vacío y error para cada consulta; permitir reintentar sin borrar las selecciones anteriores que sigan siendo válidas. La confirmación solo se habilita tras seleccionar un municipio de la provincia actual.
- Confirmar devuelve códigos y nombres de los tres niveles. Cerrar, cancelar o pulsar Escape no devuelve una selección y no altera el estado de quien abra el diálogo. La pantalla anfitriona y su integración quedan para otra entrega.
- Ofrecer etiquetas visibles, navegación por teclado, foco perceptible y disposición adaptable a pantallas estrechas conforme a `agents_wiki/frontend/experiencia.md` y al marco de diálogos vigente.

## Consultas diferidas y dependencia

La carga diferida se refiere a **peticiones HTTP del frontend**, no a posponer la importación inicial ni a modificar las tablas de MariaDB. El proveedor de datos del diálogo debe poder solicitar comunidades, provincias de una comunidad y municipios de una provincia, pero **no se fija todavía** cómo construirá la última lista a partir del contrato HTTP: la issue #50 prevé paginación y la #59 resolverá si corresponde una consulta provincial completa u otro mecanismo. No inventar un endpoint ni un límite de página para eludir esa decisión.

La construcción y las pruebas aisladas del modal pueden avanzar con un proveedor simulado. La conexión y verificación contra datos reales **no pueden darse por terminadas** hasta que #50 aporte la API, #59 resuelva el contrato provincial y se compruebe el consumo real. Si la solución elegida no permite cargar de forma aceptable un desplegable provincial completo, reabrir el diseño de esa interacción con la usuaria antes de cambiarla.

## Comprobación

1. Verificar con pruebas del frontend que las solicitudes se disparan al abrir y al cambiar cada nivel, nunca para todas las provincias o todos los municipios a la vez; que los niveles dependientes se limpian y que una respuesta antigua no sustituye a la vigente.
2. Cubrir listas vacías, fallos y reintentos, cancelación sin resultado, confirmación solo con municipio válido y conservación de códigos INE con ceros iniciales.
3. Comprobar el recorrido con teclado, la devolución de foco y el comportamiento en móvil. Ejecutar `npm run build` y `npm test -- --watch=false` desde `web/` al implementar; las pruebas con datos reales quedan pendientes de la integración bloqueada.

## Decisiones y documentación al implementar

- La usuaria confirmó el modal de **solo selección**, reutilizable y sin pantalla anfitriona en esta entrega; tres desplegables con carga por nivel y lista municipal de la provincia elegida; resultado con códigos y nombres de toda la jerarquía.
- Confirmó que «lazy loading» significa evitar transferir todos los datos al navegador mediante consultas diferidas, **sin** cambiar la carga inicial de la base de datos. Pidió aplazar la decisión del contrato municipal hasta que exista la API y registrar el problema en una issue separada (#59).
- Revisar `agents_wiki/frontend/dialogos.md` y `agents_wiki/frontend/datos-y-estado.md` para reflejar el comportamiento efectivamente implementado. Si la carga por nivel merece registrar una alternativa arquitectónica no obvia, proponer un ADR en `agents_wiki/frontend/ADR.md` con contexto, decisión, alternativas y consecuencias; no escribirlo durante la planificación. Tras acordar #59, actualizar `agents_wiki/backend/api-e-integraciones.md` y, si procede, `agents_wiki/backend/ADR.md` en el trabajo de esa issue.

**Estado del plan:** APPROVED. La usuaria lo aprobó expresamente y autorizó por separado guardarlo en esta ruta; no autorizó implementarlo, hacer commits ni publicar.

**Aprobación previa:** ninguna

**Dudas pendientes:** el mecanismo HTTP y el rendimiento de la lista municipal provincial se resolverán en #59 tras disponer del resultado de #50. Esta duda bloquea la integración con datos reales, no la definición ni las pruebas aisladas del componente.

**Descartado:** cargar los municipios de todo el país, sustituir el tercer desplegable por autocompletado y modificar ahora la importación inicial de MariaDB.

**Fuera de alcance:** CRUD del catálogo, pantalla anfitriona, autenticación/permisos, cambio de esquema o carga inicial de la base de datos y declarar completa una integración con API que aún no existe.
