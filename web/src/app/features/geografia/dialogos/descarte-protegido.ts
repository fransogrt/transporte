import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';

import { mensajeErrorApi } from '../../../api/api';
import { ConfirmacionService } from '../../../shared/ui/dialogos/confirmacion/confirmacion-service';

/** Cómo presentar en el formulario un guardado que el servidor rechazó. */
export interface FalloDeGuardado {
  mensaje: string;
  /** El código INE ya existe: solo puede ocurrir en el alta; el error va junto al código. */
  codigoDuplicado: boolean;
}

/** Traduce el fallo de un guardado en un mensaje mostrable. */
export function falloDeGuardado(error: unknown): FalloDeGuardado {
  return {
    mensaje: mensajeErrorApi(error),
    codigoDuplicado: error instanceof HttpErrorResponse && error.status === 409,
  };
}

/**
 * Protección frente a cambios sin guardar en un formulario de diálogo. El
 * diálogo pregunta antes de cerrarse; si hay cambios, pide confirmación y no se
 * cierra hasta aceptar. Como la decisión del cierre es síncrona, la respuesta
 * llega después: solo al aceptar se cierra el diálogo.
 */
export class DescarteProtegido {
  private readonly confirmacion = inject(ConfirmacionService);
  private confirmando = false;
  private descartado = false;

  /**
   * Decide si el diálogo puede cerrarse ahora. No puede mientras guarda; sin
   * cambios, sí; con cambios, espera la confirmación de descartarlos y, una vez
   * concedida, deja cerrar.
   */
  permitirCierre(hayCambios: () => boolean, guardando: () => boolean, cerrar: () => void): boolean {
    if (this.descartado) {
      return true;
    }
    if (guardando()) {
      return false;
    }
    if (!hayCambios()) {
      return true;
    }
    if (!this.confirmando) {
      this.confirmando = true;
      void this.confirmacion
        .open(
          { titulo: 'Descartar cambios' },
          {
            mensaje: 'Tienes cambios sin guardar. Si sales, se perderán.',
            textoAceptar: 'Descartar',
          },
        )
        .then((descartar) => {
          this.confirmando = false;
          if (descartar) {
            // Volver a pedir el cierre ya no encuentra cambios que proteger
            this.descartado = true;
            cerrar();
          }
        });
    }
    return false;
  }
}
