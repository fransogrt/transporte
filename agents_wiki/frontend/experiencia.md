---
description: Áreas de la aplicación y criterios de interacción, accesibilidad y diseño adaptable.
---

# Experiencia de usuario

## Áreas de la aplicación

| Área | Qué permite hacer |
| --- | --- |
| Web pública | Consultar el seguimiento por número de expedición, calcular el precio y el plazo de una expedición, entrar en el portal del cliente o del trabajador e iniciar el registro. |
| Portal del cliente | Consultar los pedidos y sus expediciones, pagos y documentos. Preparar nuevas expediciones, contratarlas desde el carrito y consultar el perfil empresarial. |
| Panel del trabajador | Gestionar el catálogo de municipios: consulta, alta, edición y borrado. Al pulsar el resto de secciones del panel se abre un diálogo que indica que están en construcción; el listado de pedidos previsto como pantalla inicial y el resto de gestiones del catálogo quedan pendientes. El panel de métricas de la especificación es una posible ampliación. |

El cálculo es público. La contratación y las direcciones del pedido se muestran al cliente autenticado que corresponda. El seguimiento anónimo presenta la información pública de la expedición según la [regla de privacidad del dominio](../dominio/seguimiento.md).

La portada prioriza el seguimiento por número de expedición y reúne los tres accesos públicos: alta de cliente, portal del cliente y acceso de trabajadores. El cálculo se ofrece desde la cabecera y desde un segundo bloque de la portada, que abre el aviso del cotizador mientras no exista el servicio (ADR-04 de [Decisiones de frontend](ADR.md)). Cliente y trabajador comparten una misma página de acceso, con el perfil elegido y los identificadores correspondientes (ADR-05).

La vista `/mis-datos` abre el portal de cliente: barra oscura propia con navegación y el icono de usuario, que abre el desplegable de cuenta con los datos de la empresa, el acceso a «Mis datos» y «Salir» (ADR-09 y ADR-10 de [Decisiones de frontend](ADR.md)) sobre un canvas claro, con el formulario de nombre, CIF de solo lectura, contacto (email y teléfono) y cuenta de cobro, y la acción discreta de cambiar la contraseña. Mientras no existan sesión ni API de perfil, muestra datos ficticios de ejemplo: «Guardar», «Salir» y «Cambiar la contraseña» no simulan operaciones reales y avisan de que no hay servicio. «Cancelar» restaura los valores de ejemplo. La cabecera pública se mantiene en las demás páginas (ADR-08 de [Decisiones de frontend](ADR.md)). Véanse `web/src/app/features/mis-datos/paginas/mis-datos/mis-datos.ts` y `web/src/app/shared/common/cabecera/cabecera.html`.

La ruta `/geografia/municipios` abre la primera pantalla del panel del trabajador con el marco propio de barra lateral en azul profundo (ADR-11 de [Decisiones de frontend](ADR.md)): arriba el isotipo con el nombre y la etiqueta «Panel del trabajador»; las diez secciones del panel —Pedidos, Expediciones, Clientes, Trabajadores, Tarifas, Tramos, Provincias, Facturas Recibidas, Cuentas y Mi usuario—, cada una con su icono (ADR-13 de [Decisiones de frontend](ADR.md)) y agrupadas bajo los rótulos Operación, Catálogo, Administración y Mi cuenta, con «Provincias» como sección activa y única con pantalla; y al pie el bloque de la persona trabajadora con su nombre y la salida. Las secciones sin pantalla abren un diálogo que indica que están en construcción y, sin sesión, «Salir» explica en el mismo diálogo que no puede cerrarla (ADR-14 de [Decisiones de frontend](ADR.md)). El listado presenta código INE, nombre y provincia, con filtro por provincia y búsqueda por nombre que ignora tildes. El alta y la edición comparten un diálogo con el [marco común](dialogos.md) —código de cinco dígitos como texto, de solo lectura al editar, nombre y provincia fija— y el borrado pide confirmación; los municipios que son capital de provincia o centro de zona no se pueden borrar y muestran el motivo. Mientras no exista la API de mantenimiento, las operaciones cambian solo una copia en memoria de un recorte real del catálogo y el aviso lo declara tras cada operación (ADR-12 de [Decisiones de frontend](ADR.md)). Véanse `web/src/app/features/geografia/paginas/municipios/` y `web/src/app/shared/common/panel-trabajador/`.

## Interacción

Las pantallas de gestión siguen el patrón de listado y detalle. La interfaz presenta las acciones permitidas por el rol y el estado, y el servidor valida cada operación. Las confirmaciones breves siguen el [patrón de diálogos](dialogos.md).

La [arquitectura del frontend](arquitectura.md) recoge las decisiones sobre Angular, Angular Material, navegación y estilos que comparten las tres áreas.

[Especificación unificada, apartado 17](../fuentes/transportes-levante-v2.pdf)

## Accesibilidad y diseño adaptable

- **Teclado.** Se puede recorrer la pantalla con Tab y Mayús+Tab, y activar los controles con Enter o Espacio según corresponda. El foco es visible en todo momento.
- **Formularios.** Cada campo tiene una etiqueta visible. Los errores aparecen junto al campo e indican con texto qué hay que corregir.
- **Móvil.** En una pantalla estrecha, las acciones principales siguen accesibles y los listados permiten consultar todos los datos esenciales.
