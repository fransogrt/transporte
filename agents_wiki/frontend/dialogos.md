---
description: Ubicación, apertura, resultados y accesibilidad de los diálogos de Angular Material, y los avisos temporales.
---

# Diálogos

Los diálogos son interacciones modales breves, como confirmar una acción o mostrar un mensaje que requiere atención. Las pantallas a las que se navega, como el detalle de un pedido, tienen su propia ruta.

## Patrón común

Se aplica el ADR-03 de [Decisiones de frontend](ADR.md).

1. Cada diálogo tiene un componente standalone sin selector y un fichero `<nombre>-service.ts` en la misma carpeta. Los diálogos genéricos viven en `shared/ui/dialogos/<nombre>/` y los de una funcionalidad en `features/<funcionalidad>/dialogos/<nombre>/`. En `shared/ui/dialogos/` vive también el aviso temporal `notificacion/`, que no es un diálogo: su servicio lo muestra con `MatSnackBar` abajo a la derecha.
2. El contenido se envuelve en `<tl-dialogo>`. El marco del curso va en `web/src/app/shared/ui/componentes/dialogo/` y el Sass del contenedor Material en `web/src/styles/s02_vendor/material/_dialog.scss`. La portada usa ese marco para mostrar el aviso de disponibilidad del cotizador. La cuenta de cliente también lo usa para ese aviso. Los ficheros del marco y de su adaptación de Material proceden de Logongas (CC BY-SA 4.0).
3. La página inyecta el servicio del diálogo y llama a `open()` con `ConfiguracionDialogo` como primer argumento, seguido de los datos propios. El servicio llama a `MatDialog.open()` y el componente recibe los datos tipados mediante `MAT_DIALOG_DATA`.
4. El servicio usa el título como nombre accesible, configura `autoFocus: 'first-tabbable'` y expresa `maxWidth` en `vw`. El foco abre en un control y no en el contenedor: en el marcado con `cdkFocusInitial` —el primer campo que se escribe de un formulario: el código INE en las altas, el nombre al editar una comunidad o un municipio y la comunidad al editar una provincia; «Cancelar» en una confirmación y su único botón en un aviso— y, sin marca, en la cruz; solo un diálogo sin ningún control recibiría el foco en el contenedor (ADR-18 de [Decisiones de frontend](ADR.md)). Material gestiona el foco dentro del modal y el cierre con Escape. Al cerrar, el foco vuelve al elemento que lo tenía al abrir el diálogo.
5. El Sass del diálogo aplica sus clases a los elementos de su propia plantilla, como la clase del formulario que ordena sus campos, y no cuenta con un ancestro común: `MatDialog` crea el panel fuera de la plantilla, así que un selector que espere una clase propia en un ancestro del contenido no se aplica nunca.

## Resultado

Un diálogo informativo puede devolver la referencia `MatDialogRef`. En una confirmación, el servicio resuelve `Promise<boolean>` a partir de `afterClosed()` y devuelve `true` solo al aceptar explícitamente. Cancelar, cerrar con la cruz, pulsar Escape o hacer clic en el fondo devuelve `false`. La página ejecuta la acción únicamente tras obtener `true`.

El selector territorial, en `shared/ui/dialogos/selector-territorial/`, es un diálogo genérico con resultado tipado: su servicio resuelve una `Promise` con la comunidad, la provincia y el municipio confirmados, o `null` si se cierra sin confirmar. El proveedor de datos se pasa tras la configuración, según el ADR-07 de [Decisiones de frontend](ADR.md).

El diálogo de no disponible, en `shared/ui/dialogos/dialogo-no-disponible/`, es informativo: muestra un título y un mensaje, que se pasa tras la configuración, y se cierra con su botón, con la cruz, con Escape o con un clic fuera. Las pantallas del panel del trabajador lo abren para las secciones sin pantalla y para «Salir» sin sesión mediante `explicarNoDisponible`, en `features/geografia/paginas/pantalla.ts` (ADR-14 de [Decisiones de frontend](ADR.md)).

La confirmación genérica, en `shared/ui/dialogos/confirmacion/`, resuelve `Promise<boolean>` y recibe un mensaje, un detalle opcional y el texto de sus botones. La gestión territorial la usa para borrar, para el cambio de comunidad de una provincia y para descartar un formulario con cambios. Con `peligrosa`, la confirmación es destructiva: aceptar pierde algo sin recuperación, como eliminar en los tres niveles —incluida la última capital— o descartar cambios. Su botón de aceptar va relleno en rojo de baliza con etiqueta blanca, distinto del azul de «Guardar»; el detalle se lee con peso y «Cancelar» sigue recibiendo el foco al abrir (ADR-21 de [Decisiones de frontend](ADR.md)). El cambio de comunidad de una provincia es un aviso previo y no es destructiva.

Los diálogos con formulario pasan todo cierre por `closePredicate`, que remite a `puedeCerrarse()` del componente: con cambios sin guardar abren la confirmación «Descartar cambios» tanto desde Cancelar como desde la cruz, Escape o un clic fuera; mientras están guardando no se cierran; y solo el botón «Guardar» envía (`features/geografia/dialogos/descarte-protegido.ts`). Si el servidor rechaza el guardado con un mensaje que se refiere a un campo, el error se lee junto a ese campo, con lo escrito intacto; si no se refiere a ninguno, o el campo no se puede corregir, en el aviso del diálogo (ADR-24 de [Decisiones de frontend](ADR.md)). Lo que no se edita se dice con texto y sin control, como el código INE al editar. Los campos de los diálogos de gestión territorial van perfilados, con la misma apariencia que el buscador de las pantallas (ADR-23 de [Decisiones de frontend](ADR.md)).

Los avisos temporales de `NotificacionService` informan del resultado de una operación: éxito, advertencia y error, con 4, 6 y 8 segundos respectivamente. El error se anuncia con urgencia y los demás sin interrumpir; el tipo se dice con texto además del color. El aviso no captura el puntero: deja pulsar los controles que cubre y solo su botón de cerrar recibe el clic.

[Patrón docente de diálogos](https://logongas.es/doku.php?id=clase:daw:diw:angular-dialogos) · [Documentación de MatDialog](https://material.angular.dev/components/dialog/overview)
