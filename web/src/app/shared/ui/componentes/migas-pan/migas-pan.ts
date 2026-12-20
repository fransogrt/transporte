import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

/**
 * Un nivel del recorrido. Los anteriores enlazan a su ruta; el actual no lleva
 * ruta, o se ignora la que traiga.
 */
export interface MigaPan {
  readonly etiqueta: string;
  readonly ruta?: string;
}

/**
 * Migas de pan del sistema: el recorrido jerárquico hasta la pantalla actual,
 * con los niveles anteriores como enlaces reales, que se abren en pestaña
 * nueva. Es genérica: quien la usa indica las migas y sus rutas.
 */
@Component({
  selector: 'tl-migas-pan',
  imports: [RouterLink],
  templateUrl: './migas-pan.html',
  styleUrl: './migas-pan.scss',
})
export class MigasPan {
  /** Migas del recorrido, de la raíz al nivel actual. */
  readonly migas = input.required<readonly MigaPan[]>();
  /** Nombre accesible de la navegación. */
  readonly etiqueta = input('Migas de pan');
}
