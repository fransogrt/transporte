import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';

import { Dialogo } from '../../componentes/dialogo/dialogo';

/** Datos de una confirmación genérica. */
export interface DatosConfirmacion {
  titulo: string;
  /** Pregunta principal, con el nombre de lo afectado citado. */
  mensaje: string;
  /** Aviso secundario opcional; por ejemplo, que la acción no se puede deshacer. */
  detalle?: string;
  textoAceptar?: string;
  textoCancelar?: string;
  /**
   * Aceptar pierde algo sin recuperación, como eliminar un territorio o descartar
   * unos cambios: el botón de aceptar va en rojo de baliza, distinto del azul de
   * «Guardar», y lo irreversible se lee con peso.
   */
  peligrosa?: boolean;
}

/**
 * Confirmación genérica: una pregunta con dos respuestas. Devuelve `true`
 * solo al aceptar; cualquier otro cierre equivale a cancelar.
 */
@Component({
  imports: [Dialogo, MatButton, MatDialogClose],
  templateUrl: './confirmacion.html',
  styleUrl: './confirmacion.scss',
})
export class Confirmacion {
  protected readonly data = inject<DatosConfirmacion>(MAT_DIALOG_DATA);
  private readonly referencia = inject<MatDialogRef<Confirmacion, boolean>>(MatDialogRef);

  protected aceptar(): void {
    this.referencia.close(true);
  }
}
