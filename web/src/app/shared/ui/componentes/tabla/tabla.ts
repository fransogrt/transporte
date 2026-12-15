import { Component, TemplateRef, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';

/** Una columna del listado: texto propio o plantilla de celda. */
export interface ColumnaTabla<T> {
  /** Encabezado de la columna. */
  readonly titulo: string;
  /** Texto de la celda para el valor directo de la fila. */
  readonly valor?: (fila: T) => string;
  /** Plantilla de celda para contenidos propios; recibe la fila como `$implicit`. */
  readonly plantilla?: TemplateRef<PlantillaColumna<T>>;
  /**
   * Clase extra aplicada a las celdas del cuerpo de esta columna. Por la
   * encapsulación de estilos, solo resulta en clases definidas en los
   * estilos de este componente o globales; las de una página no alcanzan
   * a las celdas.
   */
  readonly clase?: string;
}

/** Contexto de una plantilla de celda o de acciones: la fila completa. */
export interface PlantillaColumna<T> {
  $implicit: T;
}

/**
 * Tabla de datos del sistema: encabezado sobrio, celdas de texto o de
 * plantilla y columna opcional de acciones al final. La composición se
 * repite en las pantallas de gestión, así que vive como pieza genérica de
 * interfaz en `shared/ui/componentes/`.
 */
@Component({
  selector: 'mlt-tabla',
  imports: [NgTemplateOutlet],
  templateUrl: './tabla.html',
  styleUrl: './tabla.scss',
})
export class Tabla<T> {
  /** Columnas del listado, en orden, sin la columna de acciones. */
  readonly columnas = input.required<readonly ColumnaTabla<T>[]>();
  /** Filas a representar; el filtrado y el orden los aporta quien usa la tabla. */
  readonly filas = input<readonly T[]>([]);
  /** Nombre accesible de la región que permite desplazar la tabla. */
  readonly etiqueta = input.required<string>();
  /** Texto del cuerpo cuando no hay filas. */
  readonly mensajeVacio = input('No hay datos que mostrar.');
  /** Plantilla de las acciones por fila; su columna se añade al final. */
  readonly plantillaAcciones = input<TemplateRef<PlantillaColumna<T>>>();
  /** Encabezado de la columna de acciones. */
  readonly etiquetaAcciones = input('Acciones');
  /** Identidad de cada fila para el seguimiento de `@for`; por defecto, la propia fila. */
  readonly rastrear = input<(fila: T) => unknown>( (fila: T) => fila );

  protected columnasTotales(): number {
    return this.columnas().length + (this.plantillaAcciones() ? 1 : 0);
  }
}
