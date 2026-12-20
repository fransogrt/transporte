import { Injectable, inject } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';

import { ConfiguracionDialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { DatosDialogoDisponibilidad, DialogoDisponibilidad } from './dialogo-disponibilidad';

@Injectable({ providedIn: 'root' })
export class DialogoDisponibilidadService {
  private readonly dialog = inject(MatDialog);

  open(configuracion: ConfiguracionDialogo): MatDialogRef<DialogoDisponibilidad> {
    return this.dialog.open<DialogoDisponibilidad, DatosDialogoDisponibilidad>(
      DialogoDisponibilidad,
      {
        data: { titulo: configuracion.titulo },
        width: configuracion.width ?? '480px',
        maxWidth: configuracion.maxWidth ?? '90vw',
        ariaLabel: configuracion.titulo,
        // Sin controles en el cuerpo, el foco abre en la cruz: un control visible, no el contenedor
        autoFocus: 'first-tabbable',
      },
    );
  }
}
