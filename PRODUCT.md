# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Transportes Levante es una plataforma B2B para contratar, gestionar y supervisar expediciones de mercancías por carretera entre empresas. No tiene un actor principal: sus áreas pesan lo mismo y cada encargo decide a quién sirve.

- **Visitante**: calcula expediciones, consulta precios, plazos, rutas y seguimiento público, e inicia el registro. No contrata ni accede a información privada.
- **Cliente**: empresa contratante. Gestiona sus datos, carrito, pedidos propios, pagos pendientes, facturas, albaranes y seguimiento. Se identifica con su CIF, que no puede cambiar; solo modifica nombre, IBAN y contraseña, y no puede darse de baja.
- **Trabajador**: usuario interno que administra la operación logística, los catálogos, los cobros y la contabilidad. Se identifica con su correo electrónico, es dado de alta por otro trabajador y no puede eliminarse a sí mismo. El panel solo es accesible a los trabajadores.
- **Sistemas externos**: empresas cliente automatizadas, que llaman a la API con su clave, y el banco, que confirma transferencias y ejecuta pagos.

La autorización limita siempre los pedidos y las expediciones a su empresa propietaria.

## Product Purpose

Que una empresa conozca el precio y el plazo de un envío antes de contratarlo, lo contrate y lo pague sin hablar con la transportista y siga cada expedición hasta su entrega; y que la transportista dirija esa operación, sus catálogos, sus cobros y su contabilidad desde el mismo producto.

## Positioning

Los tres rasgos que la especificación atribuye al producto y que deben conservarse. No hay afirmaciones comerciales más allá de ellos:

- **Precio y plazo antes de contratar.** El cálculo es público y sale de la categoría de la mercancía y de la ruta que determina el catálogo territorial.
- **Seguimiento público sin datos privados.** Cualquiera consulta una expedición por su número y obtiene su estado y su ruta, nunca nombres, direcciones ni bultos.
- **Automatizable por API.** Una empresa cliente puede operar con su clave de API, sin pasar por las pantallas.

## Operating Context

- **Contratar.** El cliente calcula una expedición, la añade al carrito y contrata el pedido. La contratación es atómica: si falla una expedición no se crea un pedido parcial ni se vacía el carrito. Para cambiar una expedición del carrito se calcula una nueva.
- **Pagar.** Los cobros son transferencias que confirma el banco. El primer cobro genera la factura y confirma el pedido; la recogida exige el pago completo.
- **Operar.** El trabajador autoriza la recogida, el avance de cada tramo y la entrega, y mantiene el catálogo territorial. La interfaz de seguimiento solo representa el estado que el trabajador ha autorizado; el mapa animado representa la ruta contratada, no una posición GPS.
- **Consultar y gestionar.** La contratación y la gestión se hacen en el ordenador, en el despacho. El móvil se usa sobre todo para consultar: seguimiento y avisos.
- **Hablar.** Se usa la terminología del glosario del dominio (`agents_wiki/dominio/glosario.md`): albarán, bulto, categoría de mercancía, cliente, cobro, expedición, factura emitida, pedido, ruta, seguimiento, tramo y trabajador. El estado comercial del pedido y el estado logístico de la expedición no se confunden.

## Capabilities and Constraints

Reglas del producto que la especificación fija:

- **Cotización.** La categoría admisible más pequeña se asigna automáticamente, salvo para mercancía peligrosa. Si se superan los límites de peso o volumen, la expedición se rechaza: no se divide. El precio incluye IVA.
- **Rutas.** Solo hay envíos dentro de la península. La ruta se determina por la provincia y la zona logística de origen y destino, no por optimización de distancia, y solo existe si están disponibles todos sus tramos.
- **Pedidos.** Un pedido está pendiente de pago, recibido, pendiente del segundo pago, enviado, entregado o cancelado. Solo se cancela entero antes del primer cobro. Al contratar se congela la información contractual: los cambios posteriores del catálogo no afectan al pedido.
- **Documentos.** El primer cobro genera una única factura emitida para todo el pedido. Cada expedición genera un albarán al recogerse, que se firma en la entrega.
- **Catálogo.** El código INE identifica a cada territorio y no cambia. Una provincia con municipios y una comunidad con provincias no se pueden borrar. El servidor calcula qué se puede borrar y por qué, y la interfaz lo respeta.
- **Validación.** Todo lo que se valida en un formulario se valida también en el backend.

Condiciones a las que está sujeto el trabajo de interfaz:

- **Tecnología.** Angular con Angular Material, Sass y tokens de diseño; backend Spring Boot. Son requisitos del curso.
- **Convenciones vinculantes.** Las decisiones de `agents_wiki/frontend/ADR.md`: estructura de carpetas del curso, prefijo `tl` para componentes reutilizables y tokens, diálogos con el patrón docente e iconos SVG declarados en el propio componente, sin fuente de iconos.
- **Idioma.** La interfaz y la documentación del producto están en castellano.
- **Despliegue.** Se sirve por http, sin https, en la red interna del centro.
- **Estado de las pantallas.** Una pantalla puede existir y no tener servicio detrás. El estado vigente de cada una está en la wiki (`agents_wiki/frontend/experiencia.md`), no aquí.

Por decidir:

- La norma formal de accesibilidad que exigir al producto.
- Cómo se aplican las dos variantes de color a la interfaz.

## Brand Commitments

- El producto se llama **Transportes Levante**; sus siglas son TL.
- Los logos originales están en `fuentes/identidad/logos/` y los derivados en uso, en `web/public/identidad/`. No se sustituyen por otros.
- La identidad tiene dos variantes de color, **Ruta clásica** y **Logística premium**, con el ámbar cálido como advertencia común (`agents_wiki/frontend/paleta.md`). Se conservan las dos: elegir una sola pierde una opción acordada.

## Evidence on Hand

- Especificación unificada del producto, que fija el dominio, las pantallas oficiales y el sistema de diseño: `fuentes/transportes-levante-v2.pdf` y su versión HTML en `agents_wiki/fuentes/transportes_levante.html`.
- Enunciado y requisitos no funcionales del curso: `fuentes/enunciado/`.
- Wiki vigente del proyecto: `agents_wiki/`.
- Fotografía de la portada: `web/public/portada/hero-camion.jpg`.
- No hay clientes, testimonios, casos de éxito, métricas ni datos reales de expediciones. Es un proyecto docente: no se inventan.

## Product Principles

1. **Fiel a la especificación.** No se inventan datos, estados ni afirmaciones que la especificación no respalde.
2. **Honesto con lo que existe.** Lo que aún no tiene servicio lo dice; nunca aparenta una operación real.
3. **Lo público no expone.** El seguimiento público muestra el estado y la ruta, nunca datos de la empresa.
4. **Cada encargo nombra a quién sirve.** No hay actor principal: la decisión se toma por pantalla y se dice.
5. **Consultar en el móvil, gestionar en el ordenador.** Lo esencial se consulta en cualquier ancho; la contratación y la gestión se piensan para el escritorio.

## Accessibility & Inclusion

Criterios vigentes del proyecto (`agents_wiki/frontend/experiencia.md`):

- Se recorre la pantalla con teclado y el foco es visible en todo momento: los controles de Angular Material lo marcan con el color primario y, en la barra oscura del portal, con la capa de estado blanca. Las pantallas del panel abren con un enlace «Saltar al contenido».
- Cada pantalla del panel tiene un único título principal con su nombre, que la pestaña del navegador repite.
- Al abrir un diálogo, el foco va a su primer control: el primer campo de un formulario o «Cancelar» en una confirmación.
- Cada campo tiene una etiqueta visible y cada error se explica con texto junto al campo. Tras un rechazo del servidor, el foco pasa al campo que lo motivó o al aviso del diálogo, y nunca queda fuera del diálogo.
- Los listados anuncian la carga y los errores, y declaran su orden.
- En una pantalla estrecha, las acciones principales siguen accesibles y los datos esenciales se consultan sin desbordar horizontalmente.

No se ha fijado una norma formal que exigir.
