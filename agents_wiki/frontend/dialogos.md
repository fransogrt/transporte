---
description: Ubicación, apertura, resultados y accesibilidad de los diálogos de Angular Material.
---

# Diálogos

Los diálogos son interacciones modales breves, como confirmar una acción o mostrar un mensaje que requiere atención. Las pantallas a las que se navega, como el detalle de un pedido, tienen su propia ruta.

## Patrón común

Se aplica el ADR-03 de [Decisiones de frontend](ADR.md).

1. Cada diálogo tiene un componente standalone sin selector y un fichero `<nombre>-service.ts` en la misma carpeta. Los diálogos genéricos viven en `shared/ui/dialogos/<nombre>/` y los de una funcionalidad en `features/<funcionalidad>/dialogos/<nombre>/`.
2. El contenido se envuelve en `<mlt-dialogo>`. El marco del curso va en `web/src/app/shared/ui/componentes/dialogo/` y el Sass del contenedor Material en `web/src/styles/s02_vendor/material/_dialog.scss`. La portada usa ese marco para mostrar el aviso de disponibilidad del cotizador. La cuenta de cliente también lo usa para ese aviso. Los ficheros del marco y de su adaptación de Material proceden de Logongas (CC BY-SA 4.0).
3. La página inyecta el servicio del diálogo y llama a `open()` con `ConfiguracionDialogo` como primer argumento, seguido de los datos propios. El servicio llama a `MatDialog.open()` y el componente recibe los datos tipados mediante `MAT_DIALOG_DATA`.
4. El servicio usa el título como nombre accesible, configura `autoFocus: 'dialog'` y expresa `maxWidth` en `vw`. Material gestiona el foco dentro del modal y el cierre con Escape. Al cerrar, el foco vuelve al elemento que lo tenía al abrir el diálogo.
5. El Sass del diálogo aplica sus clases a los elementos de su propia plantilla, como la clase del formulario que ordena sus campos, y no cuenta con un ancestro común: `MatDialog` crea el panel fuera de la plantilla, así que un selector que espere una clase propia en un ancestro del contenido no se aplica nunca.

## Resultado

Un diálogo informativo puede devolver la referencia `MatDialogRef`. En una confirmación, el servicio resuelve `Promise<boolean>` a partir de `afterClosed()` y devuelve `true` solo al aceptar explícitamente. Cancelar, cerrar con la cruz, pulsar Escape o hacer clic en el fondo devuelve `false`. La página ejecuta la acción únicamente tras obtener `true`.

El selector territorial, en `shared/ui/dialogos/selector-territorial/`, es el primer diálogo genérico y el primero con resultado tipado: su servicio resuelve una `Promise` con la comunidad, la provincia y el municipio confirmados, o `null` si se cierra sin confirmar. El proveedor de datos se pasa tras la configuración, según el ADR-07 de [Decisiones de frontend](ADR.md).

El diálogo de no disponible, en `shared/ui/dialogos/dialogo-no-disponible/`, es informativo: muestra un título y un mensaje, que se pasa tras la configuración, y se cierra con su botón, con la cruz, con Escape o con un clic fuera. La pantalla Provincias del panel del trabajador lo abre para las secciones sin pantalla y para «Salir» sin sesión (ADR-14 de [Decisiones de frontend](ADR.md)).

[Patrón docente de diálogos](https://logongas.es/doku.php?id=clase:daw:diw:angular-dialogos) · [Documentación de MatDialog](https://material.angular.dev/components/dialog/overview)
