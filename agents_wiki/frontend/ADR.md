---
description: Decisiones vigentes sobre Angular, la estructura docente, los diálogos, la cabecera de portal, el panel de trabajador, la gestión territorial y las dos variantes de color.
---

# Decisiones de frontend

## ADR-01 · La SPA usa Angular y Angular Material

**Contexto:** Transporte necesita una interfaz pública y dos áreas autenticadas. El equipo conoce los fundamentos de las SPA y el curso aporta ejemplos en Angular y Angular Material.
**Decisión:** Usar Angular con TypeScript, componentes standalone, Angular Router y formularios reactivos. Usar Angular Material para los controles y Sass y tokens de diseño para su personalización.
**Alternativas descartadas:** React, Vue y una SPA en JavaScript sin framework. Angular permite seguir las referencias docentes y aprovechar directamente los componentes de Material.
**Consecuencias:** Las tres áreas comparten tecnología, componentes y convenciones de [arquitectura](arquitectura.md) y [acceso a datos](datos-y-estado.md).

## ADR-02 · La estructura de carpetas sigue la referencia del curso

**Contexto:** La especificación unificada incluye un árbol ilustrativo de Angular y el curso establece una estructura común para sus proyectos.
**Decisión:** Adoptar como obligatoria la [estructura de carpetas del curso](https://logongas.es/doku.php?id=clase:daw:diw:angular-estructura-carpetas) bajo `web/`, con sus convenciones de nombres y dependencias.
**Alternativas descartadas:** Adoptar el árbol ilustrativo de la especificación, que agrupa servicios HTTP y modelos de seguimiento dentro de la funcionalidad.
**Consecuencias:** La [arquitectura](arquitectura.md) fija la ubicación de cada pieza. `features/` importa además `core/`, una ampliación respecto a la referencia del curso (ADR-17). El [mapa de seguimiento](mapa-de-seguimiento.md) aplica esta misma estructura.

## ADR-03 · Los diálogos tienen un marco común y un servicio propio

**Contexto:** Las confirmaciones y otras interacciones breves requieren un comportamiento modal coherente.
**Decisión:** Adoptar el [patrón docente de diálogos](https://logongas.es/doku.php?id=clase:daw:diw:angular-dialogos) con `MatDialog`, el marco `tl-dialogo` y un servicio de apertura por diálogo.
**Alternativas descartadas:** Abrir cada diálogo directamente desde las páginas o implementar ventanas modales a mano. El patrón docente concentra la configuración y mantiene un marco común.
**Consecuencias:** Cada servicio define los datos de entrada y el resultado de su [diálogo](dialogos.md). Las páginas llaman al servicio correspondiente.

## ADR-04 · La portada prioriza el seguimiento y los accesos

**Contexto:** La especificación ilustra una portada centrada en el formulario de cálculo. El producto también permite consultar el seguimiento de forma anónima y tiene tres accesos públicos distintos: alta de cliente, portal del cliente y acceso de trabajadores.
**Decisión:** La portada abre con una fotografía real de carretera y sitúa el buscador de seguimiento como acción principal. Debajo, ofrece los tres accesos públicos. El cálculo sigue disponible desde la cabecera y desde un bloque secundario, que abre el aviso del cotizador mientras no exista el servicio.
**Alternativas descartadas:** Mantener el cálculo como única acción principal, como en el boceto de la especificación. Se descartó porque el visitante que ya tiene una expedición no encuentra su tarea y los accesos quedan escondidos en la cabecera.
**Consecuencias:** El seguimiento tiene página propia en `/seguimiento` y los accesos comparten la página `/acceso` (ADR-05). La portada no inventa estados de expedición: sin servicio de seguimiento, la consulta muestra un aviso.

## ADR-05 · Cliente y trabajador comparten la página de acceso

**Contexto:** El cliente se identifica con CIF y el trabajador, con correo electrónico. Son dos públicos con la misma tarea inmediata: iniciar sesión.
**Decisión:** Usar una sola página, `/acceso`, con un selector de perfil que cambia la etiqueta y la validación del identificador. El parámetro `perfil=trabajador` abre directamente el acceso de trabajadores.
**Alternativas descartadas:** Dos páginas y dos rutas separadas, como `/entrar` y `/entrada-trabajadores`. Duplicar formulario, validación y estilos no aportaba nada al usuario y complicaba la cabecera.
**Consecuencias:** La cabecera enlaza a `/acceso` y la portada enlaza a `/acceso?perfil=trabajador` desde «Acceso trabajadores». Mientras no exista la autenticación, el formulario avisa de que no se inicia sesión.

## ADR-06 · La identidad visual admite dos variantes de color

**Contexto:** La referencia visual de la aplicación presenta Ruta clásica y Logística premium, con cuatro colores por variante y un acento alternativo común. Los estilos actuales de `web/src/styles/s01_utilities/_variables.scss` todavía contienen la paleta anterior.
**Decisión:** Conservar ambas variantes como referencias vigentes de la identidad visual. Sus colores base y los tonos derivados se documentan en la [paleta](paleta.md); el ámbar cálido es el color de advertencia compartido. Su tono 700 es el primero aplicado a un token (`--tl-sys-color-ambar-1`), elegido por ser el más claro de la escala que alcanza 3:1 sobre blanco como color no textual; la asignación de las demás funciones a tokens requiere comprobar contraste y queda pendiente.
**Alternativas descartadas:** Elegir una sola de las dos variantes de la referencia, pues perdería la otra opción que forma parte de la identidad acordada.
**Consecuencias:** Los futuros tokens y el tema de Angular Material deberán poder representar ambas variantes. Esta decisión no implica que la interfaz actual ya las aplique.

## ADR-07 · El selector territorial recibe sus datos por un proveedor propio

**Contexto:** El selector territorial es un diálogo genérico de `shared/ui/`, pero la tabla de dependencias de la [arquitectura](arquitectura.md) no permite que `shared/ui/` importe `api/` ni al revés. Además, la pantalla anfitriona todavía no existe.
**Decisión:** El diálogo define en su carpeta la interfaz `ProveedorDatosTerritoriales` y el servicio de apertura la recibe como argumento tras la configuración. El servicio del catálogo, en `api/catalog/`, queda independiente y la futura pantalla anfitriona construirá en su funcionalidad el adaptador entre ambos, donde las dependencias cruzadas sí están permitidas. El proveedor rechaza con un `Error` de mensaje mostrable, de modo que la adaptación del `problem+json` del backend queda en el adaptador.
**Alternativas descartadas:** Inyectar el servicio del catálogo en el diálogo o registrar un `InjectionToken` desde `api/`, ambas rompen la tabla de dependencias; y un proveedor exclusivamente simulado, que condenaba la integración real a rehacer el diálogo.
**Consecuencias:** Las pruebas del diálogo usan proveedores simulados y las del servicio de catálogo, el cliente HTTP de pruebas. Ninguna pantalla abre todavía el selector; el catálogo ya se consume sin autenticación desde la [gestión territorial](experiencia.md), así que el adaptador se construirá en la funcionalidad que lo use.

## ADR-08 · La vista de cuenta de cliente no simula una sesión ni un guardado

**Contexto:** La referencia visual de «Mis datos» requiere una cabecera y edición de perfil, pero el acceso todavía no inicia sesión y no hay API de perfil.
**Decisión:** Presentar la vista con datos ficticios de ejemplo y sin rótulos que rompan la maqueta; las acciones avisan en cuanto se intentan y no hay servicio. Mantener la navegación pública en el resto de páginas.
**Alternativas descartadas:** Guardar los datos del ejemplo en el navegador o afirmar que se han actualizado, porque aparentaría una cuenta real y expondría información privada sin autorización; bloquear toda la vista hasta que exista el backend impediría construir y revisar la interfaz solicitada.
**Consecuencias:** La pantalla podrá conectarse a una sesión y un servicio de perfil autorizados más adelante; hasta entonces no modifica datos de ningún cliente ni permite cerrar sesión.

## ADR-09 · El portal de cliente usa barra oscura sobre canvas claro

**Contexto:** La zona de cliente (`/mis-datos`) compartía presentación con la web pública (cabecera blanca y fondo arena), su navegación se solapaba en anchos intermedios y se pidió un aspecto de portal real sin inventar datos operativos (ADR-08).
**Decisión:** La variante de portal de la cabecera (clase `cabecera--portal`, para las áreas autenticadas) usa el azul profundo de la marca (`azul-2`) como barra con tinta blanca, repartida en tres zonas centradas: el isotipo cuadrado de la marca a la izquierda en silueta blanca monocroma (`identidad/isotipo-tl-blanco.png`, derivada del original), porque el «TL» bicolor se funde con el azul de la barra; el logo horizontal bicolor queda para la web pública, donde pesa menos. A la derecha va la imagen de avatar de usuario por defecto como disparador del desplegable de cuenta, con los datos de la empresa, el acceso a «Mis datos» y la salida (ADR-10), sin botón propio que robe la atención a la navegación. La barra no muestra el nombre de la empresa: este queda en el desplegable de cuenta, en el menú compacto y en las etiquetas accesibles del icono. El canvas de la zona es blanco con un 5 % del azul de marca y las tarjetas flotan sin borde duro. Los overrides oscuros quedan acotados a la clase de la variante y la cabecera pública permanece clara. El panel del menú compacto sigue blanco.
**Alternativas descartadas:** Mantener la cabecera clara, que no distinguía la zona privada; widgets con datos ficticios, que contradicen ADR-08; sustituir el logo por otro distinto, que rompería la identidad compartida con la web pública; mantener el isotipo bicolor sobre la barra, donde el azul marino se pierde y el fondo blanco dibuja una pastilla ajena; monocromar el isotipo con el propio azul de la barra, que lo haría invisible (contraste 1:1); y el logo horizontal bicolor en el footer, que exigía una pastilla blanca ajena al fondo azul.
**Consecuencias:** Las futuras páginas del portal reutilizarán la variante oscura y el canvas claro; la variante y sus identificadores se nombran sin referencias al cliente (`cabecera--portal`, entrada `portal`), un nombre neutro que se conserva aunque el panel del trabajador navegue en barra lateral propia (ADR-11); el footer común pinta un azul medio de marca, más claro que la barra, con el logo horizontal en silueta blanca (`identidad/logo-horizontal-blanco.png`, derivada del original) y apto para sus textos en blanco. El contraste blanco sobre `azul-2` es ≈17,9:1 (AA holgado); el foco de teclado se expresa con la capa de estado blanca tematizada en la variante. La cabecera pública conserva sus tokens base porque los oscuros no la alcanzan.

## ADR-10 · El icono de perfil abre un desplegable de cuenta con la salida

**Contexto:** La barra del portal mostraba a la vez el icono de usuario enlazado a «Mis datos» y un botón «Salir» de texto discreto; la salida ocupaba sitio propio en la barra, duplicaba la zona de cuenta y robaba atención a la navegación principal (ADR-09).
**Decisión:** Quitar el botón «Salir» de la barra: el icono de perfil pasa a ser el disparador de un desplegable de cuenta (`mat-menu`) que muestra los datos de la empresa (nombre y correo, este último llega por el nuevo input opcional `correoUsuario`), un acceso a «Mis datos» y la opción «Salir». Mientras no exista sesión, «Salir» avisa de que no es posible cerrarla (ADR-08).
**Alternativas descartadas:** Mantener el icono como enlace directo a «Mis datos» junto a un botón de salida, que era el reparto a sustituir; y mostrar el nombre de la empresa en la barra, que ensancha la zona de usuario y contradice el reparto en tres zonas de ADR-09.
**Consecuencias:** El desplegable vive en el overlay de la CDK, fuera de la barra, así que no hereda la tinta de la variante oscura y define sus colores literales, como el menú compacto. El acceso a «Mis datos» queda dentro del desplegable en vez del icono, y el menú compacto conserva la salida para móvil y tablet, donde el icono no se muestra.

## ADR-11 · El panel del trabajador navega en una barra lateral propia

**Contexto:** La primera pantalla del panel del trabajador encajaba en la variante de portal de la cabecera mediante una entrada de área, pero la estructura completa del panel —pedidos, expediciones, clientes, trabajadores, tarifas, tramos, gestión territorial, facturas recibidas, cuentas y mi usuario— desborda una barra superior y pide el marco de gestión clásico de las aplicaciones internas.
**Decisión:** El panel del trabajador usa el marco propio `tl-panel-trabajador`, en `shared/common/panel-trabajador/`: barra lateral en azul profundo con el isotipo, el nombre y la etiqueta «Panel del trabajador» arriba; las diez secciones del panel —solo Gestión territorial tiene pantalla y navega a `/gestion-territorial`; el resto emite `noDisponible`, que la pantalla responde con el diálogo de no disponible (ADR-14)—, cada una con su icono (ADR-13) y agrupadas en este orden bajo los rótulos Operación, Catálogo, Administración y Mi cuenta, que siguen lo que el [dominio](../dominio/usuarios.md) atribuye a la persona trabajadora —operación logística, catálogos, cobros y contabilidad— más su propia cuenta; y, al pie, el bloque de la persona trabajadora con su nombre y la salida, un botón de solo icono con nombre accesible «Salir». La sección activa se marca con `aria-current="page"` y una pastilla blanca con la tinta del azul profundo. La marca y el bloque de persona trabajadora no se mueven: solo la navegación se desplaza cuando no cabe, y con poca altura la lateral se compacta sin rótulos para que quepan todas las secciones. En pantallas estrechas la lateral pasa a franja superior desplazable. La cabecera queda para el portal del cliente y la web pública, cada una con su variante, y no ofrece entrada al panel.
**Alternativas descartadas:** Mantener la cabecera de portal con la entrada de área para el trabajador, que condensaba mal diez secciones y duplicaba la zona de cuenta; una barra lateral genérica con las secciones recibidas por entrada, porque la estructura del panel es propia de Transporte y repetirla en cada pantalla invitaría a divergencias; y una lista plana de secciones sin iconos ni rótulos, que se leía como texto y no dejaba reconocer los grupos ni la sección activa de un vistazo.
**Consecuencias:** Cada pantalla nueva del panel se compone dentro de `tl-panel-trabajador` indicando su sección activa y abre el diálogo de no disponible (ADR-14) cuando el panel emite `noDisponible`; las tres pantallas de gestión territorial lo hacen con `explicarNoDisponible`, en `features/geografia/paginas/pantalla.ts`. El marco convierte ese contenido en el contenido principal de la página y abre con su enlace de salto (ADR-19). La web pública y el portal del cliente no cambian. El bloque de usuario sustituye al desplegable de cuenta del portal (ADR-10), que sigue siendo exclusivo del cliente. El panel no lleva el footer común, que pintaría un segundo bloque idéntico a la lateral: el canvas de la pantalla llega hasta abajo y el azul profundo queda reservado a la barra lateral.

## ADR-12 · El mantenimiento territorial persiste en el backend a través de `CatalogApi`

**Contexto:** La pantalla de municipios era una maqueta sin API de mantenimiento. Hoy el backend mantiene los tres niveles del catálogo y el perfil `dev` permite usarlo en local sin sesión de trabajador.
**Decisión:** Las páginas y los diálogos de [gestión territorial](experiencia.md) leen y escriben el catálogo con `CatalogApi`, sin copia local. El servidor calcula qué se puede eliminar y por qué, lo devuelve con cada respuesta y lo vuelve a comprobar al borrar; la interfaz lo respeta en vez de repetir las reglas. Los diálogos conservan el marco común (ADR-03).
**Alternativas descartadas:** Seguir operando en memoria o pasar a `localStorage`, que aparentaría persistencia sin existir; bloquear el mantenimiento hasta que exista la autenticación de trabajadores, que impediría usar y revisar las pantallas; y el autoguardado, que haría difícil descartar una edición a medias.
**Consecuencias:** La gestión necesita el backend con el perfil `dev`; sin él, la pantalla muestra el error de lectura. Las reglas de borrado dejan de evaluarse en el cliente. El nombre de la persona trabajadora del pie del panel sigue siendo un dato de ejemplo.

## ADR-13 · Los iconos son trazados SVG declarados en el propio componente

**Contexto:** La aplicación no carga ninguna fuente de iconos: sus dos únicos iconos, la cruz de los diálogos y la hamburguesa de la cabecera, se dibujan con pseudoelementos de CSS. La barra lateral del panel (ADR-11) necesitaba un icono por sección y esa técnica no escala a un juego de iconos.
**Decisión:** Cada icono se declara como trazados SVG en el componente que lo usa y se dibuja con un `<svg viewBox="0 0 24 24">` cuyos `<path>` reciben su trazo por enlace de atributo, con `stroke: currentColor` para que herede la tinta del control y de sus estados. Los iconos son decorativos: llevan `aria-hidden="true"` y el nombre accesible lo aporta el texto del control o su `aria-label`. Todos comparten la cuadrícula de 24 puntos y un trazo redondeado de 1,75. Su geometría procede de los juegos [Feather Icons](https://feathericons.com) (licencia MIT) y [Lucide](https://lucide.dev) (licencia ISC), con las figuras convertidas a trazados; cada constante del panel indica su icono de origen.
**Alternativas descartadas:** Cargar una fuente de iconos como Material Symbols, que añade una dependencia de red y de un recurso que la aplicación no usa; seguir con pseudoelementos de CSS, adecuado para uno o dos trazos pero no para un juego de iconos; enlazar el SVG con `innerHTML`, que queda a merced de los elementos y atributos que el sanitizador de Angular admita para SVG; y un sprite SVG compartido, que obliga a mantener un registro central antes de que más de un componente necesite iconos.
**Consecuencias:** No hay registro central de iconos: cada componente declara los suyos junto a su uso. Cuando varios componentes necesiten el mismo juego, tendrá sentido una pieza de `shared/ui/` que lo recoja.

## ADR-14 · Las secciones sin pantalla del panel se explican en un diálogo modal

**Contexto:** Del panel del trabajador solo Gestión territorial tiene pantalla; las otras nueve secciones emiten `noDisponible` (ADR-11) y «Salir» también lo hace mientras no exista sesión. La pantalla respondía con un aviso de texto en línea sobre el contenido, que no pedía ningún reconocimiento. Se pidió que al pulsar una sección sin implementar saltara un modal que indicara que está en construcción.
**Decisión:** Las secciones sin pantalla y «Salir» sin sesión abren el diálogo genérico `shared/ui/dialogos/dialogo-no-disponible/`: recibe un título y, tras la configuración, un mensaje, y se cierra con su botón, con la cruz, con Escape o con un clic fuera. El título nombra la sección —«Pedidos» está en construcción— y es el nombre accesible del diálogo; «Salir» explica que no hay sesión iniciada que cerrar. El panel no cambia: sigue emitiendo `noDisponible` y es la pantalla la que abre el diálogo, igual que la cabecera deja en sus páginas la respuesta a `noDisponible`.
**Alternativas descartadas:** Conservar el aviso en línea, que se sustituye a petición de la persona usuaria; un diálogo propio de `features/geografia/`, que obligaría a las demás secciones a importar un diálogo ajeno cuando tengan pantalla; y que el propio `tl-panel-trabajador` abriera el diálogo, porque el patrón reserva la apertura a la página que inyecta el servicio (ADR-03) y cambiaría el contrato de emisión del panel.
**Consecuencias:** Las próximas pantallas del panel abren el mismo diálogo hasta que su sección tenga pantalla —gestión territorial lo hace con `explicarNoDisponible`, en `features/geografia/paginas/pantalla.ts`—; el portal del cliente conserva sus avisos en línea (ADR-08). Ya son tres las pantallas que comparten ese auxiliar; conviene revisar si el marco debe abrir el diálogo por sí mismo cuando el panel tenga más secciones con pantalla.

## ADR-15 · Los componentes reutilizables y los tokens CSS usan el prefijo `tl`

**Contexto:** `web/angular.json` generaba los componentes con el prefijo `mlt`, que no corresponde a las siglas de Transportes Levante. Lo usaban los seis componentes con selector —la raíz, la cabecera, el footer, el marco de los diálogos, el panel del trabajador y la tabla— y las variables del sistema de diseño, de modo que la aplicación se identificaba con un prefijo ajeno a su marca.
**Decisión:** Fijar `tl` como `prefix` de `web/angular.json`. Los componentes reutilizables y la raíz usan `tl-`, y los tokens CSS propios `--tl-sys-`, para compartir las siglas de Transportes Levante y evitar prefijos incompatibles en componentes nuevos. El cambio de nombre conserva valores, cascada y apariencia: solo varían los nombres de los selectores y de las variables.
**Alternativas descartadas:** Renombrar solo la tabla o conservar dos prefijos: dejaría inconsistentes los estilos y componentes compartidos.
**Consecuencias:** Un componente generado con la CLI toma `tl-` por defecto, y las plantillas, los estilos y las pruebas que lo referencian usan ese nombre. Los tokens de Angular Material conservan su `--mat-sys-`: el prefijo `tl` se aplica únicamente a lo propio. La [arquitectura](arquitectura.md) recoge la convención.

## ADR-16 · Los listados de gestión reutilizan una tabla configurable y mantienen una página por entidad

**Contexto:** Comunidades, provincias y municipios forman tres niveles con la misma forma —búsqueda, ordenación, acciones por fila— y volúmenes muy distintos: quince comunidades, cuarenta y siete provincias y cerca de ocho mil municipios.
**Decisión:** `tl-tabla`, en `shared/ui/componentes/tabla/`, es genérica y declarativa: recibe columnas y filas y, opcionalmente, ayuda de encabezado, ordenación, plantillas de celda y de acciones, estado de carga, mensaje de vacío y paginador; solo emite los cambios de página y de orden y no conoce el backend ni reglas territoriales. Cada nivel tiene página y ruta propias, unidas por `tl-migas-pan`, y solo el nombre de comunidades y provincias enlaza. Comunidades y provincias se filtran y ordenan en la página; los municipios, en el servidor.
**Alternativas descartadas:** Mostrar los tres listados a la vez y una única página dinámica para las tres entidades, que dificultan enlazar y abrir en pestañas nuevas un nivel concreto; hacer pulsable toda la fila, que confunde el enlace con las acciones; paginar comunidades y provincias en el servidor, innecesario con tan pocas filas; y descargar todos los municipios para paginarlos en Angular, que traslada un catálogo grande al navegador.
**Consecuencias:** Quien usa la tabla aporta las filas ya preparadas y conserva su estado con `core/estado-tablas/` (ADR-17). Las tres pantallas comparten el layout `l-gestion`, en `web/src/styles/s05_layouts/_gestion.scss`, y una cuarta gestión puede reutilizar tabla, migas y layout.

## ADR-17 · El estado de visualización de los listados se conserva por territorio en `sessionStorage`

**Contexto:** Bajar de provincias a municipios, volver atrás o cambiar de sección del panel perdía la búsqueda, la página y el orden de cada listado.
**Decisión:** `core/estado-tablas/` mantiene una señal por listado con la búsqueda, la página, el tamaño de página, la columna y el sentido de orden, y la guarda en `sessionStorage` con una clave por nivel y códigos territoriales, como `gestion-territorial:municipios:11`. Solo guarda preferencias, nunca datos del catálogo, que se vuelven a pedir; un almacenamiento bloqueado o ilegible no impide arrancar y, al leerlo, se descartan los campos guardados con otro tipo; cada listado puede corregir además los suyos. El estado de municipios se guarda por provincia, no por comunidad.
**Alternativas descartadas:** Conservarlo solo en memoria, que lo pierde al recargar; y `localStorage`, que lo haría durar entre visitas aunque son filtros temporales.
**Consecuencias:** El estado sobrevive a navegar, recargar y cambiar de sección dentro de la misma pestaña y desaparece al cerrarla. `features/` pasa a importar `core/`, que la referencia del curso no preveía (ADR-02): se admite porque `core/` es el lugar de los servicios sin interfaz comunes a la aplicación y solo depende de `api/`. Los guards que necesitan `shared/ui/` no caben en `core/` y viven en la funcionalidad que los usa, como `features/geografia/paginas/validar-territorio.ts`.

## ADR-18 · Los diálogos abren con el foco en su primer control, no en el contenedor

**Contexto:** El patrón docente configuraba `autoFocus: 'dialog'`: al abrir, el foco iba al contenedor del diálogo, que no muestra indicador, y la primera pulsación de Tab caía en la cruz de la cabecera. Quien usa teclado no veía dónde estaba el foco y quien usa lector de pantalla necesitaba un tabulador más para llegar al formulario.
**Decisión:** Cada servicio configura `autoFocus: 'first-tabbable'` y el diálogo marca con `cdkFocusInitial` el control que recibe el foco: el primer campo de un formulario, «Cancelar» en una confirmación y su único botón en un aviso. Sin marca, el foco va al primer control tabulable, la cruz, que sí muestra indicador.
**Alternativas descartadas:** Mantener el foco en el contenedor y darle un contorno, que dejaba la cruz como primer tabulador; `'first-heading'`, que detiene el foco en el título; y pasar un selector CSS como `autoFocus`, que acopla cada servicio a la plantilla y, en un aviso sin controles en el cuerpo, no mueve el foco a ningún sitio.
**Consecuencias:** Aceptar una confirmación exige un paso deliberado desde «Cancelar». En un teléfono, abrir un formulario muestra el teclado en pantalla de inmediato. La prueba del foco inicial debe dar geometría a los controles del DOM de pruebas, que sin ella el CDK considera invisibles y no enfoca.

## ADR-19 · El marco del panel aporta el contenido principal y su enlace de salto enfoca, no navega

**Contexto:** Con once paradas de Tab en la barra lateral antes del contenido, faltaba un enlace de salto. La aplicación declara `<base href="/">`, que fija la raíz de sus rutas, así que un enlace de solo fragmento se resuelve contra ella y lleva a la portada. Además, cada pantalla llevaba su propio `<main>`: el destino del salto habría dependido de que todas le dieran el mismo `id`.
**Decisión:** `tl-panel-trabajador` envuelve el contenido proyectado en el `<main>` de la página, con `id` y `tabindex="-1"`, y abre con el enlace «Saltar al contenido», que al activarse lleva el foco al contenido principal sin seguir el enlace. Las pantallas del panel no declaran su propio `<main>`.
**Alternativas descartadas:** Convenir un `id` en el `<main>` de cada pantalla, que una pantalla nueva puede olvidar sin que nada falle; un botón en lugar de un enlace, cuando el enlace dice mejor que se salta a un punto de la misma página; y retirar `<base href>`, que la aplicación necesita para resolver sus direcciones.
**Consecuencias:** Toda pantalla del panel tiene un único contenido principal y un primer foco que evita la barra lateral sin acordar nada con la página (ADR-11). La dirección no cambia al saltar y la prueba del marco comprueba ambas cosas.
