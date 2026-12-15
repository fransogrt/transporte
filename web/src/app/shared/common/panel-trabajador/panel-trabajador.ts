import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Sección del panel del trabajador; con `ruta` navega y sin ella avisa de que no está disponible. */
interface SeccionPanel {
  readonly etiqueta: string;
  readonly ruta?: string;
}

const SECCIONES: readonly SeccionPanel[] = [
  { etiqueta: 'Pedidos' },
  { etiqueta: 'Expediciones' },
  { etiqueta: 'Clientes' },
  { etiqueta: 'Trabajadores' },
  { etiqueta: 'Tarifas' },
  { etiqueta: 'Tramos' },
  { etiqueta: 'Provincias', ruta: '/geografia/municipios' },
  { etiqueta: 'Facturas Recibidas' },
  { etiqueta: 'Cuentas' },
  { etiqueta: 'Mi usuario' },
];

/**
 * Marco del panel del trabajador: barra lateral en azul profundo con la
 * marca, las secciones del panel y el bloque de la persona trabajadora.
 * El contenido de cada pantalla se proyecta en el cuerpo.
 */
@Component({
  selector: 'mlt-panel-trabajador',
  imports: [RouterLink],
  templateUrl: './panel-trabajador.html',
  styleUrl: './panel-trabajador.scss',
})
export class PanelTrabajador {
  /** Secciones del panel, en su orden de la barra lateral. */
  protected readonly secciones = SECCIONES;

  /** Etiqueta de la sección activa; marca el elemento actual de la navegación. */
  readonly activo = input('');
  /** Nombre de la persona trabajadora para el bloque inferior. */
  readonly nombreUsuario = input('');
  /** Correo de la persona trabajadora, junto a su nombre. */
  readonly correoUsuario = input('');
  /** Emite la etiqueta de las secciones sin pantalla y de «Salir», sin sesión todavía. */
  readonly noDisponible = output<string>();
}
