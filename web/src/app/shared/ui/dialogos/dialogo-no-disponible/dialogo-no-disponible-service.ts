import { Injectable, inject } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { ConfiguracionDialogo } from '../../componentes/dialogo/dialogo';
import { DatosDialogoNoDisponible, DialogoNoDisponible } from './dialogo-no-disponible';

@Injectable({ providedIn: 'root' })
export class DialogoNoDisponibleService {
  private readonly dialog = inject(MatDialog);

  /**
   * Abre el aviso de que lo solicitado no está disponible y devuelve su
   * referencia. Se cierra con su botón, con la cruz, pulsando Escape o
   * haciendo clic en el fondo, sin devolver ningún resultado.
   */
  open(
    configuracion: ConfiguracionDialogo,
    datos: Omit<DatosDialogoNoDisponible, 'titulo'>,
  ): MatDialogRef<DialogoNoDisponible> {
    return this.dialog.open<DialogoNoDisponible, DatosDialogoNoDisponible>(DialogoNoDisponible, {
      data: { ...datos, titulo: configuracion.titulo },
      width: configuracion.width ?? '480px',
      maxWidth: configuracion.maxWidth ?? '90vw',
      ariaLabel: configuracion.titulo,
      // El foco abre en su único botón, marcado con `cdkFocusInitial`, y no en la cruz
      autoFocus: 'first-tabbable',
    });
  }
}
