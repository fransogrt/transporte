---
description: Áreas de la aplicación y criterios de interacción, accesibilidad y diseño adaptable.
---

# Experiencia de usuario

## Áreas de la aplicación

| Área | Qué permite hacer |
| --- | --- |
| Web pública | Consultar el seguimiento por número de expedición, calcular el precio y el plazo de una expedición, entrar en el portal del cliente o del trabajador e iniciar el registro. |
| Portal del cliente | Consultar los pedidos y sus expediciones, pagos y documentos. Preparar nuevas expediciones, contratarlas desde el carrito y consultar el perfil empresarial. |
| Panel del trabajador | Gestionar el catálogo territorial: comunidades, provincias y municipios, en tres listados enlazados con consulta, alta, edición y borrado. Al pulsar el resto de secciones del panel se abre un diálogo que indica que están en construcción; el listado de pedidos previsto como pantalla inicial queda pendiente. El panel de métricas de la especificación es una posible ampliación. |

El cálculo es público. La contratación y las direcciones del pedido se muestran al cliente autenticado que corresponda. El seguimiento anónimo presenta la información pública de la expedición según la [regla de privacidad del dominio](../dominio/seguimiento.md).

La portada prioriza el seguimiento por número de expedición y reúne los tres accesos públicos: alta de cliente, portal del cliente y acceso de trabajadores. El cálculo se ofrece desde la cabecera y desde un segundo bloque de la portada, que abre el aviso del cotizador mientras no exista el servicio (ADR-04 de [Decisiones de frontend](ADR.md)). Cliente y trabajador comparten una misma página de acceso, con el perfil elegido y los identificadores correspondientes (ADR-05).

La vista `/mis-datos` abre el portal de cliente: barra oscura propia con navegación y el icono de usuario, que abre el desplegable de cuenta con los datos de la empresa, el acceso a «Mis datos» y «Salir» (ADR-09 y ADR-10 de [Decisiones de frontend](ADR.md)) sobre un canvas claro, con el formulario de nombre, CIF de solo lectura, contacto (email y teléfono) y cuenta de cobro, y la acción discreta de cambiar la contraseña. Mientras no existan sesión ni API de perfil, muestra datos ficticios de ejemplo: «Guardar», «Salir» y «Cambiar la contraseña» no simulan operaciones reales y avisan de que no hay servicio. «Cancelar» restaura los valores de ejemplo. La cabecera pública se mantiene en las demás páginas (ADR-08 de [Decisiones de frontend](ADR.md)). Véanse `web/src/app/features/mis-datos/paginas/mis-datos/mis-datos.ts` y `web/src/app/shared/common/cabecera/cabecera.html`.

La ruta `/gestion-territorial` abre la primera pantalla del panel del trabajador con el marco propio de barra lateral en azul profundo (ADR-11 de [Decisiones de frontend](ADR.md)): arriba el isotipo con el nombre y la etiqueta «Panel del trabajador»; las diez secciones del panel —Pedidos, Expediciones, Clientes, Trabajadores, Tarifas, Tramos, Gestión territorial, Facturas Recibidas, Cuentas y Mi usuario—, cada una con su icono (ADR-13 de [Decisiones de frontend](ADR.md)) y agrupadas bajo los rótulos Operación, Catálogo, Administración y Mi cuenta, con «Gestión territorial» como sección activa y única con pantalla; y al pie el bloque de la persona trabajadora, con un nombre de ejemplo mientras no exista sesión, y la salida. Las secciones sin pantalla abren un diálogo que indica que están en construcción y, sin sesión, «Salir» explica en el mismo diálogo que no puede cerrarla (ADR-14 de [Decisiones de frontend](ADR.md)). Véanse `web/src/app/features/geografia/` y `web/src/app/shared/common/panel-trabajador/`.

## Interacción

Las pantallas de gestión del panel no siguen el patrón de listado y detalle: son tres listados jerárquicos —comunidades, provincias de una comunidad y municipios de una provincia— unidos por migas de pan navegables («Gestión territorial › Andalucía › Cádiz»). Solo los nombres de comunidades y provincias son enlaces; los municipios se muestran como texto. Una ruta que no corresponde a la jerarquía avisa y vuelve al último nivel válido. El alta, la edición y el borrado ocurren en [diálogos](dialogos.md) y no cambian la URL. La interfaz presenta las acciones permitidas por el rol y el estado, y el servidor valida cada operación.

## Gestión territorial

- **Listados.** Cada nivel reutiliza `tl-tabla` con búsqueda por nombre o código INE (en provincias, también por la capital), ordenación desde el encabezado, recuento de filas y las acciones Editar y Eliminar. Mientras carga lo anuncia. Hasta que termina la primera lectura no afirma cuántas filas hay, y mientras carga sin filas en pantalla no marca orden alguna; con filas ya leídas, la recarga conserva el recuento y la flecha de orden. Si la lectura falla sin filas que mostrar, oculta el listado y deja solo el aviso con «Reintentar», para que un fallo no parezca un catálogo vacío; si ya había filas leídas, se conservan bajo el aviso y el foco no se pierde, mientras el encabezado y el paginador mantienen la página y el orden que se pidieron, que son los que reintentará «Reintentar» (ADR-20 de [Decisiones de frontend](ADR.md)); al volver el listado tras reintentar, el foco pasa a él. La cabecera «Código INE» lleva un botón de ayuda que muestra la explicación del nivel encima del listado. Comunidades y provincias buscan y ordenan en la página; los municipios, en el servidor, con un paginador de 5, 10, 25, 50 y 100 filas (ADR-16 de [Decisiones de frontend](ADR.md)) que no aparece hasta terminar la primera lectura y después se mantiene, también con un resultado vacío.
- **Estado.** La búsqueda, la página, el tamaño y el orden de cada listado se conservan al navegar, recargar o cambiar de sección dentro de la misma pestaña (ADR-17).
- **Mantenimiento.** El alta y la edición comparten diálogo por nivel. Los códigos INE son de solo lectura al editar. Una provincia hereda la comunidad al crearse y elige zona logística y, solo al editar, comunidad y capital; un municipio hereda la provincia y su código se escribe con tres dígitos tras el prefijo fijo. Se guarda únicamente con «Guardar», que se deshabilita mientras envía; si el servidor rechaza la operación, el formulario se conserva y el error se muestra en el diálogo o junto al campo (ADR-12 de [Decisiones de frontend](ADR.md)). Al eliminar una fila, el foco pasa a la acción de la fila que ocupa su lugar o, si no queda ninguna, al botón de alta.
- **Restricciones.** Lo que no se puede borrar se explica con el motivo que calcula el servidor, sin pedir confirmación. Una provincia que cambia de comunidad pide confirmación antes de guardar. La capital se sustituye por otro municipio de la misma provincia y no se retira; borrar la última capital exige una confirmación expresa (ADR-10 de [Decisiones del backend](../backend/ADR.md)).
- **Avisos.** Cada operación termina en un aviso temporal abajo a la derecha ([diálogos](dialogos.md)).

La [arquitectura del frontend](arquitectura.md) recoge las decisiones sobre Angular, Angular Material, navegación y estilos que comparten las tres áreas.

[Especificación unificada, apartado 17](../fuentes/transportes-levante-v2.pdf)

## Accesibilidad y diseño adaptable

- **Teclado.** Se puede recorrer la pantalla con Tab y Mayús+Tab, y activar los controles con Enter o Espacio según corresponda. El foco es visible en todo momento: los botones de Angular Material muestran el anillo del color primario, que se ve sobre las superficies claras, y sus campos y desplegables marcan el foco con el indicador de su caja en ese mismo color ([arquitectura](arquitectura.md)); en la barra oscura del portal el foco sigue la capa de estado blanca de su variante (ADR-09 de [Decisiones de frontend](ADR.md)). Las pantallas del panel abren con un enlace «Saltar al contenido» que lleva el foco al contenido principal, sin recorrer la barra lateral (ADR-19 de [Decisiones de frontend](ADR.md)).
- **Orientación.** Cada pantalla del panel tiene un único título principal con su nombre, y la pestaña del navegador lo repite seguido de «Transportes Levante»; en provincias y municipios incluye el territorio.
- **Diálogos.** Al abrir un diálogo, el foco va a su primer control y no al contenedor: el primer campo de un formulario o «Cancelar» en una confirmación ([diálogos](dialogos.md)).
- **Formularios.** Cada campo tiene una etiqueta visible. Los errores aparecen junto al campo e indican con texto qué hay que corregir.
- **Listados.** Cada listado es una región con nombre, declara el orden de su columna en `aria-sort` y anuncia la carga como estado y los errores como alerta. La ayuda del código INE se abre y se cierra con su botón, que expone `aria-expanded`; la miga de pan actual se marca con `aria-current`.
- **Móvil.** En una pantalla estrecha, las acciones principales siguen accesibles y los listados permiten consultar todos los datos esenciales sin desbordar horizontalmente, también los de gestión territorial (`web/src/styles/s05_layouts/_gestion.scss`).
