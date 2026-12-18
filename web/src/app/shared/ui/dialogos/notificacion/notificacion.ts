import { Component, inject } from '@angular/core';
import { MatIconButton } from '@angular/material/button';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';

/** Clase de aviso. El tipo se dice con texto e icono: el color nunca es el único indicio. */
export type TipoNotificacion = 'exito' | 'error' | 'advertencia';

export interface DatosNotificacion {
  tipo: TipoNotificacion;
  mensaje: string;
}

type Icono = readonly string[];

// Trazados sobre la cuadrícula de 24 puntos. Su geometría procede de Feather Icons
// (MIT, © 2013-2023 Cole Bemis, https://feathericons.com), con las figuras
// convertidas a trazados y un trazo de 1,75 en lugar de 2.

/** Feather «check-circle». */
const ICONO_EXITO: Icono = ['M22 11.08V12a10 10 0 1 1-5.93-9.14', 'M22 4L12 14.01 9 11.01'];

/** Feather «alert-triangle». */
const ICONO_ADVERTENCIA: Icono = [
  'M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z',
  'M12 9v4',
  'M12 17h.01',
];

/** Feather «x-circle». */
const ICONO_ERROR: Icono = ['M12 22a10 10 0 1 0 0-20a10 10 0 1 0 0 20', 'M15 9l-6 6', 'M9 9l6 6'];

/** Feather «x», para cerrar el aviso. */
const ICONO_CERRAR: Icono = ['M18 6L6 18', 'M6 6l12 12'];

const NOMBRE: Record<TipoNotificacion, string> = {
  exito: 'Éxito',
  error: 'Error',
  advertencia: 'Atención',
};

const ICONOS: Record<TipoNotificacion, Icono> = {
  exito: ICONO_EXITO,
  error: ICONO_ERROR,
  advertencia: ICONO_ADVERTENCIA,
};

/**
 * Aviso temporal que abre `NotificacionService` en la esquina inferior
 * derecha. Lleva el tipo dicho con texto, el mensaje y un botón para cerrarlo.
 */
@Component({
  imports: [MatIconButton],
  templateUrl: './notificacion.html',
  styleUrl: './notificacion.scss',
})
export class Notificacion {
  protected readonly data = inject<DatosNotificacion>(MAT_SNACK_BAR_DATA);
  private readonly referencia = inject<MatSnackBarRef<Notificacion>>(MatSnackBarRef);

  protected readonly iconoCerrar = ICONO_CERRAR;

  protected get icono(): Icono {
    return ICONOS[this.data.tipo];
  }

  protected get nombreTipo(): string {
    return NOMBRE[this.data.tipo];
  }

  protected cerrar(): void {
    this.referencia.dismiss();
  }
}
