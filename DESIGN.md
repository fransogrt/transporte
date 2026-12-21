---
name: Transportes Levante
description: "El despacho de la transportista: azules de carretera, papeles blancos y un rojo de baliza que señala lo importante"
colors:
  azul-senalizacion: "#002147"
  azul-autopista: "#04182c"
  rojo-baliza: "#c8102e"
  ambar-calido: "#b8822e"
  arena-arcen: "#f4f1ec"
  gris-asfalto: "#55606e"
  tinta-texto: "#1a1b1f"
  blanco-marca-vial: "#ffffff"
  contorno-material: "#74777f"
  relleno-campo: "#e0e2ec"
  error-material: "#ba1a1a"
typography:
  display:
    fontFamily: "system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 5vw, 4.5rem)"
    fontWeight: 700
    lineHeight: 1.02
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "system-ui, sans-serif"
    fontSize: "clamp(2rem, 3.5vw, 2.75rem)"
    fontWeight: 700
    lineHeight: 1.08
    letterSpacing: "-0.025em"
  title:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.25rem"
    fontWeight: 700
    lineHeight: 1.25
  body:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "0.031rem"
  lead:
    fontFamily: "system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 400
    lineHeight: 1.65
  small:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 600
    letterSpacing: "0.14em"
rounded:
  radio-2: "0.5rem"
  radio-3: "0.75rem"
  radio-4: "1rem"
  radio-pastilla: "9999px"
spacing:
  espacio-3: "0.75rem"
  espacio-4: "1rem"
  espacio-5: "1.5rem"
  espacio-6: "2rem"
  espacio-7: "3rem"
components:
  boton-primario:
    backgroundColor: "{colors.azul-senalizacion}"
    textColor: "{colors.blanco-marca-vial}"
    rounded: "{rounded.radio-pastilla}"
    padding: "0 1.5rem"
    height: "2.5rem"
  boton-secundario:
    backgroundColor: "transparent"
    textColor: "{colors.azul-senalizacion}"
    rounded: "{rounded.radio-pastilla}"
    padding: "0 1.5rem"
    height: "2.5rem"
  boton-texto:
    backgroundColor: "transparent"
    textColor: "{colors.azul-senalizacion}"
    rounded: "{rounded.radio-pastilla}"
    padding: "0 0.75rem"
    height: "2.5rem"
  boton-claro:
    backgroundColor: "{colors.blanco-marca-vial}"
    textColor: "{colors.azul-senalizacion}"
    rounded: "{rounded.radio-pastilla}"
    padding: "0 1.5rem"
    height: "2.5rem"
  campo-relleno:
    backgroundColor: "{colors.relleno-campo}"
    textColor: "{colors.tinta-texto}"
    rounded: "0.25rem"
  campo-buscador:
    backgroundColor: "transparent"
    textColor: "{colors.tinta-texto}"
    rounded: "0.25rem"
    height: "2.75rem"
  campo-perfilado:
    backgroundColor: "transparent"
    textColor: "{colors.tinta-texto}"
    rounded: "0.25rem"
    height: "3.5rem"
  boton-peligroso:
    backgroundColor: "{colors.rojo-baliza}"
    textColor: "{colors.blanco-marca-vial}"
    rounded: "{rounded.radio-pastilla}"
    padding: "0 1.5rem"
    height: "3rem"
  tarjeta-gestion:
    backgroundColor: "{colors.blanco-marca-vial}"
    rounded: "{rounded.radio-2}"
    padding: "clamp(1.25rem, 3vw, 2rem)"
  tarjeta-flotante:
    backgroundColor: "{colors.blanco-marca-vial}"
    rounded: "{rounded.radio-3}"
    padding: "clamp(1.25rem, 3vw, 1.75rem)"
  dialogo:
    backgroundColor: "{colors.blanco-marca-vial}"
    rounded: "{rounded.radio-4}"
    padding: "{spacing.espacio-5}"
    width: "30rem"
  aviso:
    textColor: "{colors.gris-asfalto}"
    rounded: "0 0.5rem 0.5rem 0"
    padding: "{spacing.espacio-4}"
  aviso-temporal:
    backgroundColor: "{colors.blanco-marca-vial}"
    rounded: "{rounded.radio-2}"
    padding: "{spacing.espacio-4}"
  enlace:
    textColor: "{colors.azul-senalizacion}"
  navegacion-lateral:
    textColor: "{colors.blanco-marca-vial}"
    rounded: "{rounded.radio-2}"
    padding: "0.5rem 0.75rem"
  navegacion-lateral-activa:
    backgroundColor: "{colors.blanco-marca-vial}"
    textColor: "{colors.azul-autopista}"
    rounded: "{rounded.radio-2}"
    padding: "0.5rem 0.75rem"
---

# Design System: Transportes Levante

## Overview

**Creative North Star: "El despacho de la transportista"**

La interfaz es el despacho de una transportista seria. Las barras y los héroes visten el azul de autopista de la carrocería; el trabajo ocurre sobre papeles blancos —albaranes, facturas, listados— extendidos en un escritorio teñido de azul; y el rojo del isotipo funciona como una baliza: aparece poco y siempre donde la vista debe detenerse. Los colores llevan el nombre de la carretera que la empresa recorre (señalización, autopista, baliza, arcén, asfalto, marca vial). Los componentes son pastillas firmes sobre papel cálido: redondeados y de una sola tinta, sin adorno; la calidez está en el trato —tuteo, ayudas breves, canvas de arena de arcén— y no en la decoración.

Su ánimo es sobrio y documentado, cálido y cercano. La sobriedad viene de una sola familia tipográfica (la del sistema), de una paleta de dos azules y de sombras que apenas se ven. Lo documentado, del lenguaje de los impresos: rótulos en versalitas, líneas finas, cifras tabulares y una franja lateral que dice el tipo de cada aviso. La calidez, del trato directo y de los fondos de arena. Casi todo el producto es una herramienta para completar tareas en el escritorio: prima leer rápido, ser consistente y no sorprender. Solo la portada persuade, y lo hace con una fotografía real y un titular firme.

Referencias descartadas, confirmadas: el Material sin adaptar (el azul `#005cbb` de su paleta azure, esquinas de 28px, FAB, chips o switches por defecto), la estética de startup con degradados (degradados llamativos, cristal con desenfoque, sombras negras y duras), la landing estridente (letras gigantes en degradado, emojis, confeti, animaciones de entrada) y el panel de administración genérico (azules de plantilla, tarjetas de borde y sombra grises, iconos de relleno).

**Key Characteristics:**

- Dos azules de marca y un rojo que solo señala; ningún color sin token.
- Una sola familia tipográfica, la del sistema: titulares muy negras y apretadas, rótulos en versalitas espaciadas.
- Papel blanco sobre un escritorio con un 5 % de azul; líneas, fondos y sombras suaves derivados del azul con `color-mix`.
- Sombras tenues y teñidas de azul; la sombra profunda solo en diálogos y avisos temporales.
- Lo que se pulsa es una pastilla; lo que contiene, papel de 8, 12 o 16px; los campos, 4px.
- El estado se dice con texto e icono además del color, y el foco se ve siempre (2px de azul de señalización).
- Iconos de trazo SVG declarados en el propio componente; sin fuentes de iconos ni de texto.

## Colors

Una paleta de dos azules profundos y un rojo de marca sobre papel blanco, con un ámbar solo para advertir: los colores de la carretera puestos en un despacho.

### Primary

- **Azul de señalización** (#002147): la tinta del producto. Titulares de pantalla y de tarjeta, enlaces, indicador de foco (contorno, anillo o línea de 2px), subrayado del campo enfocado, botones rellenos, icono y franja del aviso de éxito. Es también el `primary` de Material (`--tl-sys-color-azul-1`). 16,0:1 sobre blanco.
- **Azul de autopista** (#04182c): las superficies oscuras: barra del portal, lateral del panel, héroe de la portada, cabecera de seguimiento y panel de presentación del acceso (`--tl-sys-color-azul-2`). Es la tinta de la sección activa de la lateral. 17,9:1 con blanco.
- **Rojo de baliza** (#c8102e): el acento de la marca (`--tl-sys-color-rojo-1`, 5,9:1 sobre blanco). Guion del antetítulo, remate de la tarjeta de seguimiento, borde superior del formulario de consulta, numeración de los pasos, franja y fondo del aviso de error e icono de error. Colorea una sola acción: el botón de aceptar de una confirmación destructiva, con etiqueta blanca; «Eliminar» en una fila sigue siendo texto gris de asfalto.

### Neutral

- **Arena de arcén** (#f4f1ec): el único fondo cálido (`--tl-sys-color-arena-1`): bloque «Cómo trabajamos» de la portada, registro, aviso del acceso y recuadro del resultado de seguimiento.
- **Gris de asfalto** (#55606e): el texto secundario (`--tl-sys-color-gris-2`, 6,4:1 sobre blanco): ayudas, recuentos, entradillas sobre papel, encabezados de tabla, separador de migas, acciones de fila atenuadas y el motivo que impide eliminar una fila.
- **Tinta de texto** (#1a1b1f): el color del texto de cuerpo, de las celdas y de los títulos de diálogo (`--tl-sys-color-gris-1`, alias del `on-surface` de Material; 17,2:1).
- **Blanco de marca vial** (#ffffff): las superficies (`--tl-sys-color-blanco-9`): tarjetas, paneles, diálogos, avisos temporales; y la tinta sobre los dos azules.

### Status

- **Ámbar cálido** (#b8822e): la advertencia (`--tl-sys-color-ambar-1`, tono 700 de la escala de la identidad). Franja e icono del aviso temporal de advertencia. Con 3,3:1 sobre blanco vale como trazo e icono, nunca como texto.
- **Error de formulario** (#ba1a1a): el texto de `mat-error` y el subrayado o el borde en error de los campos. Llega del tema de Material (`--mat-sys-error`), no de la marca, y no se usa fuera de los campos.

### De Material, sin personalizar

Llegan de `mat.$azure-palette`: el proyecto solo sobrescribe `primary` y `on-primary`. Se documentan porque hoy pintan la interfaz; no se extienden a usos nuevos.

- **Contorno** (#74777f): el borde de 1px del botón secundario y del campo de búsqueda (`--mat-sys-outline`, 4,5:1 sobre blanco).
- **Relleno de campo** (#e0e2ec): el fondo de los campos rellenos (`--mat-sys-surface-variant`).

### Tonos derivados

Sobre el papel no hay grises: cada tono suave es azul de señalización mezclado en blanco con `color-mix(in srgb, …)`. 4 %: filas pares de la tabla. 5 %: canvas de gestión y de portal. 8 %: baño de la fila de la tabla al pasar. 10 %: líneas finas y línea bajo cada fila de la tabla. 12 %: línea inferior de la cabecera. 14 %: borde de los paneles de acceso y registro. 16 %: lados y pie de la tabla —su cabecera es un membrete de azul de autopista— y líneas de los pasos. Los avisos de error mezclan un 5 % de rojo de baliza; el footer es un 80 % de azul de señalización con un 20 % de blanco; la lateral del panel va en degradado vertical desde un 70 % de azul de señalización con 30 % de azul de autopista hasta el azul de autopista puro. Sobre el azul de autopista la tinta blanca se gradúa: 52 % los rótulos de grupo, 55 % los iconos inactivos, 60 % la etiqueta de área de la lateral, 62 % las etiquetas de datos, 70 % la etiqueta de área del portal y el antetítulo del acceso, 72 % los enlaces inactivos y el botón de salida, 76–82 % los antetítulos y las entradillas, 85 % el legal del footer, 88 % los rótulos del membrete de la tabla y las descripciones de perfil. Todos superan 4,5:1 sobre el azul de autopista.

**Identidad pendiente.** Esta es la paleta que el código aplica hoy. La identidad de la marca contempla además dos variantes de color, Ruta clásica y Logística premium, cuya aplicación a la interfaz está aún por decidir (ADR-06 de `agents_wiki/frontend/ADR.md`). No se describen aquí: se consultan en `agents_wiki/frontend/paleta.md`, y no se eligen colores de esas variantes para un token nuevo hasta que se decida cómo se aplican.

### Named Rules

Cada regla lleva un nombre corto dentro del marco que la skill reconoce (`The … Rule`).

**The Matiz Azul Rule.** Sobre el papel no hay grises: líneas, fondos y sombras se derivan del azul de señalización con `color-mix` (4–24 %). Comprobación: un borde `#cccccc` o `#999999` sobre papel es un error de sistema.

**The Dos Tintas Rule.** Sobre el azul de autopista se escribe en blanco graduado (52–100 %); sobre el papel, con tinta de texto y gris asfalto. Nunca tinta azul sobre las barras azules, ni un tercer azul.

**The Baliza Rule.** El rojo de baliza señala, no decora: solo donde la vista debe detenerse. Guion del antetítulo, remate del buscador de seguimiento, número de paso, aviso de error y el botón de aceptar de una confirmación destructiva, que es la única acción que colorea; lo que no necesita esa atención es azul de señalización o gris de asfalto. Comprobación: dos acentos rojos a la vista en una misma tarjeta, o un botón relleno en rojo fuera de una confirmación destructiva, es un error de sistema.

## Typography

**Display / Body / Label Fonts:** una sola familia, la del sistema (`system-ui`, con `sans-serif` de respaldo; token `--tl-sys-font-default`). No se carga ninguna fuente web ni de iconos. Su carácter es neutro y legible: la personalidad la ponen el peso 700 y el interletrado apretado de los titulares, y las versalitas espaciadas de los rótulos.

### Hierarchy

- **Display** (700, `clamp(2.5rem, 5vw, 4.5rem)`, interlínea 1.02, −0.03em; `--tl-sys-font-size-8`): solo el titular de la portada, en blanco sobre azul de autopista y con `text-wrap: balance`.
- **Headline** (700, `clamp(2rem, 3.5vw, 2.75rem)`, interlínea 1.08, −0.025em): el `h1` de las páginas públicas y del portal (acceso, registro, «Mis datos»). La consulta de seguimiento usa `clamp(2.25rem, 4.5vw, 3.5rem)` con interlínea 1.05 y −0.03em. Un `h1` por pantalla, también en el panel, y la pestaña del navegador repite su nombre seguido de «Transportes Levante».
- **Title** (700, 1.25rem, interlínea 1.25; `--tl-sys-font-size-6` con `--tl-sys-line-height-tight`): título de diálogo, `h2` de sección y `h3` de paso. La tarjeta de seguimiento de la portada lo sube a 1.5rem con −0.01em.
- **Subtitle** (700, 1.125rem, +0.01em; `--tl-sys-font-size-5`): el `h1` de las pantallas de gestión, siempre en azul de señalización.
- **Lead** (400, 1.125rem, interlínea 1.6–1.65; `--tl-sys-font-size-5`): el párrafo de entrada bajo un titular; su medida se limita a 32–38ch, o a 33–38rem en las columnas anchas, y no pasa de 52ch sobre papel.
- **Body** (400, 1rem, interlínea 1.5, +0.031rem; `--mat-sys-body-large`): el texto de cuerpo; los párrafos sueltos de página usan interlínea 1.55–1.65.
- **Small** (400, 0.875rem, interlínea 1.5–1.55; `--tl-sys-font-size-2`): ayudas, avisos, recuentos, migas, celdas de tabla, navegación de la lateral y texto del aviso temporal. Es el tamaño de trabajo de las pantallas de gestión.
- **Label** (600, 0.75rem, +0.14em, versalitas): antetítulos, etiquetas de datos y encabezados de tabla. Variantes: los rótulos de la lateral van con peso 700 y +0.12em; el encabezado de tabla y el rótulo de una celda apilada, con peso 700 y +0.09em; la etiqueta de los botones es la de Material (0.875rem, 500, +0.006rem).

### Cifras

Los códigos INE, los recuentos, los números de paso y las columnas numéricas van en cifras tabulares (`font-variant-numeric: tabular-nums`), para que no bailen al ordenar o paginar.

### Named Rules

**The Rótulo Rule.** Todo lo que etiqueta va en versalitas de 12px con un tracking de 0.09–0.14em; el interletrado negativo queda para los titulares de 1.5rem o más. Comprobación: un rótulo en versalitas de menos de 12px o sin tracking, o un título de sección de 1.25rem con tracking negativo, se corrigen.

**The Familia Única Rule.** La interfaz usa únicamente `system-ui`. No se cargan fuentes web, ni fuentes de iconos, ni familias de reserva distintas de `sans-serif`.

## Layout

### Contenedores y rejillas

- **Canal central.** Cada pantalla se compone en un único canal centrado con 1rem de margen a cada lado (`calc(100% - 2 * 1rem)`) y un ancho máximo según el área: 72rem en la web pública (cabecera, portada y footer; `.l-contenido`), 64rem en las pantallas de gestión (migas y contenido), 44rem en las páginas del portal («Mis datos») y 36rem en el registro. Los formularios ocupan el ancho de su panel, con 26rem como máximo en el acceso; el buscador de gestión no pasa de 22rem.
- **Dos columnas desde 64rem.** Portada `minmax(0, 1fr) minmax(0, 25rem)`; «Cómo trabajamos» `0.9fr / 1.1fr`, con la cabecera fija al hacer scroll; acceso `0.95fr / 1.05fr`; consulta de seguimiento `1fr / 25rem`. La banda de datos de la portada pasa a tres columnas y la lateral del héroe se limita a 28rem desde 48rem.

### Puntos de ruptura

Los umbrales que usa el código son 22, 30, 35, 48, 56, 64, 85 y 90rem. A 22rem el logo pasa de 208 a 240px; a 30rem las acciones de los formularios se apilan; a 35rem los filtros ocupan una columna. 48rem es el umbral del marco: la lateral del panel pasa a franja superior. La tabla no mira la ventana sino su propio ancho: por debajo de 16rem más 7rem por columna (37rem con tres, 51rem con cinco) apila sus filas, y por debajo de 58rem los rótulos de sus columnas de texto pueden partirse en dos líneas. A 56rem la cabecera muestra la navegación y oculta la hamburguesa; a 85rem la barra del portal reparte tres zonas centradas; a 90rem aparece la etiqueta de área. Con 45.5rem o menos de alto (y 48rem o más de ancho), la lateral se compacta sin rótulos para que quepan todas las secciones.

### Densidad y ritmo

- **Densidad de escritorio.** Texto de trabajo de 0.875rem; celdas con un relleno de 0.25rem 0.75rem (0.125rem entre los datos de una fila apilada); buscador de 2.75rem de alto, a la altura del botón; barra de cabecera de 4.75rem (4.25rem en móvil).
- **Ritmo de espaciado.** Retícula de 4px con los pasos 12, 16, 24, 32 y 48px (`espacio-3` a `espacio-7`). 12px y 16px son los pasos de trabajo: 12px une lo que va junto (icono y etiqueta, acciones de una fila) y 16px separa lo que se lee por partes (campos, cabecera, filtros, acciones); el canal deja 16px a cada lado. El aire vertical de las secciones escala con la ventana mediante `clamp()`: en el canvas de gestión, `clamp(1.5rem, 3vw, 2.5rem)` arriba y `clamp(2.5rem, 5vw, 4rem)` abajo; en el relleno de las tarjetas, `clamp(1.25rem, 3vw, 2rem)`.

### Named Rules

**The Canal Central Rule.** Toda pantalla se compone en un único canal centrado, con 1rem de margen a cada lado y el ancho máximo de su área (72, 64, 44 o 36rem); solo las franjas de color (cabecera, footer, canvas) llegan a los bordes de la ventana. Comprobación: un bloque de contenido pegado al borde, o dos anchos máximos distintos en la misma área, es un error de sistema.

**The 3rem Rule.** Los botones que envían, guardan o cierran un formulario miden 3rem de alto; los de navegación y las acciones de fila, 2.5rem. Excepción vigente: el selector territorial, que todavía no tiene pantalla anfitriona.

## Elevation & Depth

Por capas: el color separa los planos y la sombra solo despega. El papel blanco se apoya en un escritorio con un 5 % de azul; esa diferencia de tono basta para separarlos, por eso las sombras del papel son ambientales, muy tenues y teñidas de azul de señalización. La sombra estructural, más baja y más opaca, se reserva a lo que flota de verdad sobre la página: los diálogos y el aviso temporal. Sobre el azul de autopista, las tarjetas claras llevan una sombra neutra y profunda, porque el azul no aporta nada sobre azul. Las tarjetas de gestión y del portal no llevan borde (ADR-09 de `agents_wiki/frontend/ADR.md`); solo los paneles de acceso y registro y la tabla se cierran con un borde de 1px.

### Shadow Vocabulary

Dos sombras definen la profundidad: la ambiente, que despega el papel, y la estructural, de lo que flota sobre la página. El resto del vocabulario, en la tabla.

- **papel-gestion** (`0 0.375rem 1.25rem color-mix(in srgb, #002147 6%, transparent)`): ambiente, separa el papel del escritorio en las pantallas de gestión.
- **sombra-5** (`0 1rem 2.5rem rgb(0 33 71 / 20%)`, el token `--tl-sys-box-shadow-5`): estructural, para el contenedor de diálogo y el aviso temporal.

Las demás sombras del sistema:

| Nombre | `box-shadow` | Uso |
| --- | --- | --- |
| papel-portal | `0 0.75rem 2rem color-mix(in srgb, #002147 7%, transparent)` | Tarjeta de «Mis datos» |
| barra-clara | `0 0.25rem 1rem color-mix(in srgb, #002147 8%, transparent)` | Cabecera pública, fija |
| panel-acceso | `0 1.5rem 3rem rgb(0 33 71 / 8%)` | Paneles de acceso y registro |
| lateral | `0.375rem 0 1.5rem color-mix(in srgb, #04182c 14%, transparent)` | Barra lateral del panel; en franja estrecha, `0 0.25rem 1rem color-mix(in srgb, #04182c 18%, transparent)` |
| barra-portal | `0 0.25rem 1rem rgb(0 0 0 / 30%)` | Barra oscura del portal sobre el canvas claro |
| flotante | `0 1.5rem 3rem rgb(0 10 20 / 35%)` | Tarjeta de seguimiento de la portada, sobre el azul de autopista; el formulario de consulta usa `0 1.5rem 3rem rgb(0 10 20 / 28%)` |

El avatar de la lateral no lleva sombra sino un anillo: `0 0 0 2px` de blanco al 18 %.

### Named Rules

**The Sombra Azul Rule.** Sobre el papel, toda sombra se tiñe del azul de señalización y no pasa del 8 % de opacidad; la sombra del 20 % (`sombra-5`) es solo para diálogos y avisos temporales. Comprobación: una sombra negra `rgb(0 0 0 / …)` sobre papel, o `sombra-5` en una tarjeta de página, es un error de sistema.

## Shapes

Dos familias de forma, según lo que haga la pieza. Lo que se pulsa es una pastilla (9999px): todos los botones de Material, la pastilla blanca de la sección activa, los avatares y el botón de salida. Lo que contiene es papel con esquinas suaves según cuánto flote: 8px (`radio-2`) para lo pegado al papel (panel de gestión, tabla, avisos, aviso temporal, buscador); 12px (`radio-3`) para las tarjetas y los paneles de página (tarjeta de seguimiento, acceso, registro, «Mis datos», formulario de consulta); 16px (`radio-4`) para el contenedor de los diálogos. Los campos rompen la curva con 4px (el `corner-extra-small` de Material; en los rellenos, solo en las esquinas superiores) para que etiqueta y texto se apoyen en una base recta.

### Líneas y remates

- **Líneas finas de 1px** derivadas del azul (10–16 %) separan bloques (filtros, acciones, pasos, filas) y enmarcan la tabla y los paneles de acceso; un trazo de 2px al 24 % subraya la cabecera de la tabla. En las barras oscuras, las líneas son blancas al 10 % (lateral) o al 20–22 % (footer, portal).
- **Franja lateral de 4px.** Todo aviso, en línea o temporal, se abre con una barra de color a la izquierda, con las esquinas derechas redondeadas (8px) y las izquierdas rectas. El color de la barra dice el tipo.
- **Remates de marca en rojo de baliza.** Un guion de 2.25rem × 2px antes del antetítulo, una barra de 2.5rem × 3px sobre el título de la tarjeta de seguimiento y un borde superior de 3px en el formulario de consulta.

### Named Rules

**The Pastilla y Papel Rule.** Redondeo completo para lo que se pulsa, 8, 12 o 16px según cuánto flote lo que contiene, 4px para los campos. Comprobación: un botón con esquinas de 8px o una tarjeta en forma de pastilla rompen el sistema.

## Components

### Botones

Pastillas firmes de una sola tinta que dicen lo que hacen («Guardar cambios», «Nueva comunidad»). Cinco variantes, todas de Angular Material (`matButton`), de 40px de alto (48px en formularios y diálogos) y con la etiqueta de Material (0.875rem, 500).

- **Primario (relleno).** Azul de señalización con texto blanco. Uno por formulario o cabecera, a la derecha.
- **Peligroso (relleno).** Rojo de baliza con texto blanco (5,9:1), para aceptar una confirmación destructiva («Eliminar», «Descartar»); ocupa el sitio del primario y no aparece fuera de un diálogo de confirmación.
- **Secundario (perfilado).** Transparente, borde de 1px contorno y texto azul de señalización: «Cancelar» y las acciones del mismo peso que la principal.
- **De texto.** Sin fondo ni borde, texto azul de señalización, relleno de 0.75rem: navegación, «Editar», «Reintentar». Atenuado en gris de asfalto para lo secundario o delicado («Eliminar» de una fila, «Cambiar la contraseña»); donde el servidor no permite eliminar, «Eliminar» queda deshabilitado.
- **Claro (relleno invertido).** Blanco con texto azul de señalización, para las acciones sobre el héroe de la portada; allí el secundario es perfilado con borde de 55 % de blanco y texto blanco. En la cabecera, el perfilado usa el borde al 35 % de su tinta.
- **De solo icono.** 40px, con nombre accesible: hamburguesa, cerrar un aviso, abrir la cuenta; 24px (44px con puntero táctil) la ayuda y el cierre de la ayuda de una columna de la tabla.

Estados: al pasar, con el foco y al pulsar, la capa de estado de Material al 8 %, 12 % y 12 % (blanca sobre el relleno; del color de la etiqueta en el resto), nunca un cambio de color de fondo. El foco añade el anillo de Material, un borde de 2px de azul de señalización sobre la caja del botón; en los botones sin fondo de las barras oscuras, que el anillo no distingue, lo marca la capa de estado blanca (véase «Foco»). Deshabilitado, el relleno se apaga a un 12 % de tinta de texto y la etiqueta al 38 %.

### Campos

Sobrios y legibles como las casillas de un impreso: etiqueta siempre visible, ayuda debajo y error en texto junto al campo. Dos aspectos de Material, uno por área; lo que no se edita, como el código INE al editar, se dice con texto y sin campo.

- **Relleno (acceso, registro y «Mis datos»).** Fondo relleno de campo (#e0e2ec), esquinas superiores de 4px, subrayado de 1px, alto de 56px. La etiqueta y el subrayado van en `on-surface-variant` (#44474e); con el foco, el subrayado pasa a 2px de azul de señalización; en error, subrayado y texto pasan a rojo de formulario (#ba1a1a). Se declara `subscriptSizing="dynamic"` para que la ayuda o el error no reserven hueco.
- **Perfilado (gestión territorial).** Borde de 1px contorno y, con el foco, borde de 2px de azul de señalización. El buscador de las pantallas lo usa compacto, con alto de 2.75rem y relleno vertical de 0.375rem; los campos de los diálogos de alta y edición, con el alto de 56px de Material. Una sola apariencia en las tres pantallas y sus diálogos (ADR-23 de `agents_wiki/frontend/ADR.md`). El código INE de un municipio se escribe tras el prefijo fijo de su provincia, que va dentro del campo como prefijo de texto, en gris de asfalto con el candado y una línea fina de 1px al 16 % antes de los dígitos; su etiqueta flota siempre, para que en reposo no se cuele entre el prefijo y los dígitos (ADR-36 de `agents_wiki/frontend/ADR.md`).
- **Ayuda y error.** `mat-hint` bajo el campo y un `mat-error` por fallo, en texto pequeño (0.75rem), que dice qué corregir; también el rechazo del servidor cuyo mensaje se refiere a un campo se lee en su `mat-error`, con lo escrito intacto. Los campos se apilan en una sola columna, con 0.75–1rem de separación.

### Foco

Siempre visible, siempre de 2px de azul de señalización; cambia la forma según el control.

- **Contorno.** Lo que no es un control de Material (enlaces, botones propios, la tabla, el enlace de salto): `outline` de 2px a 3px de distancia (`outline-offset`); en enlaces y tabla, a 2px y con esquinas de 2px. La región de la tabla solo es una parada de Tab cuando su contenido se desplaza; sin desplazamiento recibe el foco solo cuando la pantalla lo lleva hasta ella.
- **Anillo de Material.** Botones, elementos de menú y opciones de desplegable: un borde de 2px sobre la caja del propio control, con su mismo radio. Lo dibuja el indicador de foco de Material, que permanece oculto hasta que se declaran los tokens `--mat-focus-indicator-*` (`web/src/styles.scss`).
- **Indicador del campo.** `mat-form-field` no usa ese anillo: con el foco, la línea inferior (relleno) o el contorno de la caja (perfilado) pasan a 2px de azul de señalización, y la flecha del desplegable también.
- **Sobre el azul de autopista.** El anillo azul no se distingue: la lateral y el membrete de la tabla dibujan un anillo blanco de 2px a 2px y los botones de Material de la barra del portal marcan el foco con la capa de estado blanca.

### Tarjetas y paneles

Papel blanco sin borde, con la sombra tenue que le corresponde; el título manda y la acción principal se alinea a la derecha.

- **Panel de gestión.** Radio de 8px, sombra papel-gestion, relleno de `clamp(1.25rem, 3vw, 2rem)`. Cabecera con el título (1.125rem, 700, azul de señalización) y el recuento (0.875rem, gris de asfalto, tabular) a la izquierda y el botón relleno a la derecha; debajo, los filtros cerrados por una línea de 1px al 10 %.
- **Tarjeta de portal.** Radio de 12px, sombra papel-portal, relleno de `clamp(1.5rem, 4vw, 2.5rem)`; el `h1` queda fuera y el `h2` dentro, a 1rem y en azul de señalización.
- **Tarjeta flotante.** Radio de 12px, relleno de `clamp(1.25rem, 3vw, 1.75rem)`, sombra flotante, remate rojo de 2.5rem × 3px y título de 1.5rem: el buscador de seguimiento de la portada.
- **Panel de acceso y registro.** Borde de 1px al 14 %, radio de 12px, sombra panel-acceso. El de acceso se parte en dos: presentación en azul de autopista con tinta blanca y panel blanco con el formulario.

### Diálogo

Un papel que se pone encima: pide una decisión y se cierra. Contenedor blanco de radio 16px con sombra-5, de 480px de ancho (520px el de provincia) y como máximo 90vw, con un relleno de 1.5rem. La cabecera lleva el título (`h2`, 1.25rem, 700, tinta de texto) y, a la derecha, el botón de solo icono «Cerrar» (una × de 1.5rem). El contenido es un formulario en columna (separación de 1rem) o un mensaje (interlínea 1.55) con su detalle en 0.875rem gris. Las acciones van a la derecha: «Cancelar» perfilado y la acción principal rellena, ambas de 3rem y deshabilitadas mientras se guarda. El foco entra por el primer control que se escribe y no sale del diálogo; Escape o un clic fuera lo cierran. En una confirmación destructiva, aceptar va en rojo de baliza y lo irreversible se lee en tinta de texto con peso 600.

### Aviso temporal

El recibo de una operación, abajo a la derecha: blanco, radio de 8px, sombra-5 y franja izquierda de 4px según el tipo (azul de señalización para éxito, ámbar cálido para advertencia, rojo de baliza para error). Es una fila: icono de trazo de 1.25rem en el color del tipo, texto de 0.875rem con el tipo en negrita («Éxito.», «Atención.», «Error.»), y un botón de cerrar a la derecha. Dura 4, 6 y 8 segundos según el tipo. El tipo nunca depende solo del color. Deja pasar el puntero: solo su botón de cerrar recibe el clic.

### Aviso en línea

El mismo lenguaje de franja, dentro del flujo: barra de 4px a la izquierda, esquinas derechas de 8px, relleno de 1rem (0.75rem 1rem dentro de un diálogo) y texto de 0.875rem con interlínea 1.55. Error: rojo de baliza sobre un 5 % de rojo. Información: azul de señalización sobre un 5 % de azul. Resultado de la consulta: rojo de baliza sobre arena de arcén. «Reintentar» va como botón de texto, a la derecha.

### Tabla

Un listado de impreso: se recorre con la vista. Marco de 1px al 16 % solo en los lados y el pie, con radio de 8px: la cabecera lo cierra por arriba como un membrete de azul de autopista de 3rem, con rótulos en versalitas de 12px a 700 con +0.09em en blanco al 88 %; el título ordenable es un botón con un glifo neutro al 55 % de blanco que dice que ordena (al pasar, blanco puro y subrayado; la columna vigente, en blanco puro con una flecha de 14px) y el glifo sigue al rótulo en todas las columnas. Sobre el membrete el foco es un anillo blanco de 2px, como en la lateral. Orden y ayuda son botones de 24px de alto, 44px con puntero táctil. Las columnas de código y de recuento se ajustan a su contenido y ceden el resto a las de texto, cuyo rótulo puede partirse en dos líneas por debajo de 58rem. Las celdas van a 0.875rem con un relleno de 0.25rem 0.75rem, centradas en ambos ejes —también las numéricas y las acciones—, línea de 1px al 10 % bajo cada fila y tinta de texto; las filas pares llevan un baño del 4 % y, al pasar sobre cualquier fila, uno del 8 %; las columnas numéricas van en negrita y cifras tabulares. La ayuda de una columna flota bajo la cabecera como un papel de radio de 8px y borde de 1px al 16 %: no desplaza las filas; mientras está abierta el botón la describe, se cierra con su cruz o con Escape y el foco vuelve al botón cuando estaba dentro del papel. Por debajo de su umbral (véase «Puntos de ruptura») cada fila se apila como una ficha —rótulo del dato en versalitas a la izquierda, valor a la derecha, acciones al pie— y la cabecera queda como barra de orden: ningún dato ni acción sale del lienzo. Si el contenido desplaza la región, su borde derecho se funde y la región se vuelve parada de Tab. Estados: mientras carga sin filas en pantalla, una franja indeterminada de 3px de blanco sobre el membrete y un «Cargando…» centrado, sin recuento ni marca de orden y sin paginador hasta la primera lectura; con filas ya leídas, la recarga conserva el recuento y la marca de orden. El motivo por el que una fila no se puede eliminar no se muestra: queda en el DOM, fuera de la vista, como descripción de su «Eliminar» deshabilitado; solo se ve, en gris de asfalto y texto pequeño (0.75rem) bajo el nombre, cuando la acción sigue disponible (la última capital). El vacío, un mensaje centrado en gris con, si viene de una búsqueda, «Borrar búsqueda» a su lado como botón de texto; el paginador se funde con el marco (fondo transparente). Si la lectura falla sin filas que mostrar, el listado se oculta y queda solo el aviso con «Reintentar»; si ya había filas leídas, se conservan bajo el aviso. Los nombres que enlazan van en azul de señalización, subrayados.

### Migas de pan y enlaces

El camino recorrido, discreto. Las migas van a 0.875rem: enlaces en azul de señalización sin subrayado del navegador, reconocibles por su tinta y subrayado al pasar, separador «›» en gris de asfalto y la miga actual en negrita y tinta de texto. El nivel siempre aparece en el texto («Comunidades autónomas», «Provincias de Andalucía», «Municipios de Cádiz») y puede partir nombres largos sin desbordar.

En el lateral, las nueve secciones sin pantalla atenúan su texto al 62 % y su icono al 48 % sobre el azul profundo, sin etiqueta visible, elevación ni cambio de peso al pasar. Conservan el foco visible, el puntero y la apertura de su diálogo; su nombre accesible termina en «en construcción». Los enlaces de texto mantienen subrayado explícito al pasar; las migas no dibujan subrayado base del navegador y lo muestran al pasar. Foco: contorno de 2px de azul de señalización a 2px, con esquinas de 2px.

### Cabecera

Dos variantes de una misma barra fija de 4.75rem (4.25rem en móvil).

- **Pública.** Blanca, línea inferior al 12 %, sombra barra-clara, logo horizontal bicolor de 208–240px, navegación de texto en azul de señalización, separador de 1px × 1.5rem, «Entrar» perfilado y «Registrarse» relleno. Por debajo de 56rem, hamburguesa de 18px × 2px dibujada con CSS.
- **De portal** (`cabecera--portal`, áreas autenticadas). Azul de autopista, tinta blanca, sombra barra-portal, isotipo blanco de 48px, etiqueta de área en versalitas al 70 % (desde 90rem) y avatar circular de 2rem que abre la cuenta. Su navegación es de texto blanco y sus botones toman la tinta blanca. Desde 85rem reparte tres zonas centradas: marca, navegación y cuenta.

### Lateral del panel

La cabina de la persona trabajadora: azul de autopista en degradado vertical, 18rem de ancho, fija y del alto de la ventana, con la marca arriba, la navegación en medio y la persona abajo; la abre el enlace de salto «Saltar al contenido».

- **Marca.** Isotipo de 2.5rem, nombre de 1rem a 700 y la etiqueta del área en versalitas de 12px a 700 con +0.12em, al 60 %.
- **Navegación.** Grupos con rótulo al 52 %. Cada sección lleva icono de trazo de 1.25rem, texto de 0.875rem a 500 al 72 %, relleno de 0.5rem 0.75rem y radio de 8px. Al pasar, fondo al 8 % y tinta blanca, salvo en las secciones sin pantalla, que mantienen el fondo transparente, el texto al 62 % y el icono al 48 %. La activa es una pastilla blanca con texto azul de autopista a 700.
- **Pie.** Avatar de 2.25rem con anillo, nombre de 0.875rem a 600 y salida en un botón circular de 2.5rem con borde de 1px al 10 %.
- **Salto.** Antes de la lateral va el enlace «Saltar al contenido», el primer foco de la pantalla: oculto hasta que lo recibe; entonces aparece sobre la esquina superior izquierda como una etiqueta blanca de texto azul de señalización en negrita, radio de 8px y relleno de 0.5rem 0.75rem, y lleva el foco al contenido principal sin cambiar la dirección.
- **Comportamiento.** Transición de 120ms `ease` en fondo, borde y color, solo sin `prefers-reduced-motion`. En 48rem o menos pasa a franja superior desplazable, en azul de autopista plano: la pastilla activa se centra al llegar, al cambiar de sección y al cambiar el ancho de la franja. Los bordes que esconden secciones se funden en 1.5rem; con poca altura se compacta sin rótulos. Foco: anillo blanco de 2px a 2px.

### Footer

Azul de señalización al 80 % sobre blanco, línea superior de 1px al 20 % de blanco, logo horizontal en silueta blanca de 120px, legal al 85 % de blanco y relleno vertical de 1.5rem. Solo lo llevan la web pública y el portal: el panel del trabajador no lo tiene.

### Iconos

Trazados, nunca rellenos: `<svg viewBox="0 0 24 24">` con trazo de 1.75, extremos y uniones redondeados y color `currentColor`; miden 1.25rem en navegación y avisos y 0.875rem en la tabla. Son decorativos (`aria-hidden`): el nombre accesible lo pone el texto del control o su `aria-label`. La cruz de los diálogos (×, 1.5rem) y la hamburguesa se dibujan con CSS. Su geometría procede de Feather Icons y de Lucide.

### Antetítulo

El rótulo que abre un bloque: versalitas de 0.75rem a 600 con +0.14em, precedidas de un guion rojo de baliza de 2.25rem × 2px. Abre los bloques principales de acceso, registro y consulta de seguimiento.

### Fotografía

Hoy la única fotografía es el camión de la portada (`web/public/portada/hero-camion.jpg`), a sangre y cubierta por dos degradados de azul de autopista (vertical, del 92 % a transparente; horizontal, del 78 % al 24 %) que garantizan la lectura del titular blanco.

## Do's and Don'ts

### Do:

- **Do** construir con los tokens `--tl-sys-*` (color, radio, margen, relleno, tamaño) y, en los controles de Material, con sus tokens `--mat-*`.
- **Do** derivar líneas, fondos y sombras del azul de señalización con `color-mix(in srgb, var(--tl-sys-color-azul-1) N%, …)`, del 4 % al 24 %.
- **Do** dar 3rem de alto a los botones de formulario y de diálogo, y 2.5rem a los de navegación y a las acciones de fila.
- **Do** escribir sobre el azul de autopista en blanco graduado, del 52 % al 100 %; sobre sus botones de Material, la capa de estado blanca.
- **Do** usar cifras tabulares para códigos, recuentos y números de paso.
- **Do** respetar `prefers-reduced-motion`: sin la transición de la lateral y con la franja de carga de la tabla estática.
- **Do** declarar cada icono como SVG de trazo en el propio componente (cuadrícula de 24, trazo de 1.75, `currentColor`).
- **Do** tratar de tú a la persona usuaria («Tu mercancía», «Indica el nombre»).

### Don't:

- **Don't** usar Material sin adaptar: su azul `#005cbb`, esquinas de 28px, ni FAB o chips por defecto.
- **Don't** cargar fuentes web ni de iconos, ni librerías de iconos; la única familia es `system-ui`.
- **Don't** añadir degradados llamativos, cristal con desenfoque ni sombras negras y duras sobre el papel.
- **Don't** usar el ámbar cálido (#b8822e) como texto (3,3:1) ni el rojo de formulario (#ba1a1a) fuera de `mat-error`.
- **Don't** aplicar `--tl-sys-box-shadow-5` (20 %) fuera de diálogos y avisos temporales, ni pasar del 8 % en una tarjeta.
- **Don't** crear un color, radio o tamaño de letra nuevo sin token.
- **Don't** dejar un elemento sin foco visible: 2px de azul de señalización, también en los controles de Material.
- **Don't** decir un estado solo con color: el tipo en negrita en los avisos, `aria-sort`, `role="alert"`.
- **Don't** tomar colores de Ruta clásica o Logística premium para un token nuevo: su aplicación está por decidir (ADR-06).
- **Don't** usar letras gigantes en degradado, emojis, confeti ni animaciones de entrada.
