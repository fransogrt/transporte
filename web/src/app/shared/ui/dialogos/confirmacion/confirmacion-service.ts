import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { ConfiguracionDialogo } from '../../componentes/dialogo/dialogo';
import { Confirmacion, DatosConfirmacion } from './confirmacion';

@Injectable({ providedIn: 'root' })
export class ConfirmacionService {
  private readonly dialog = inject(MatDialog);

  /**
   * Abre una confirmación y resuelve `true` solo al aceptar explícitamente.
   * Cancelar, cerrar con la cruz, pulsar Escape o hacer clic en el fondo
   * resuelve `false`.
   */
  async open(
    configuracion: ConfiguracionDialogo,
    datos: Omit<DatosConfirmacion, 'titulo'>,
  ): Promise<boolean> {
    const referencia = this.dialog.open<Confirmacion, DatosConfirmacion, boolean>(Confirmacion, {
      data: { ...datos, titulo: configuracion.titulo },
      width: configuracion.width ?? '480px',
      maxWidth: configuracion.maxWidth ?? '90vw',
      ariaLabel: configuracion.titulo,
      // El foco abre en «Cancelar», marcado con `cdkFocusInitial`: aceptar exige un paso deliberado
      autoFocus: 'first-tabbable',
    });
    const resultado = await firstValueFrom(referencia.afterClosed());
    return resultado === true;
  }
}
