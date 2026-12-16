import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { ConfiguracionDialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { DatosDialogoBorrado, DialogoBorrado } from './dialogo-borrado';

@Injectable({ providedIn: 'root' })
export class DialogoBorradoService {
  private readonly dialog = inject(MatDialog);

  /**
   * Abre la confirmación de borrado y resuelve `true` solo al aceptar
   * explícitamente. Cancelar, cerrar con la cruz, pulsar Escape o hacer
   * clic en el fondo resuelve `false`, sin borrar nada.
   */
  async open(
    configuracion: ConfiguracionDialogo,
    datos: Omit<DatosDialogoBorrado, 'titulo'>,
  ): Promise<boolean> {
    const referencia = this.dialog.open<DialogoBorrado, DatosDialogoBorrado, boolean>(
      DialogoBorrado,
      {
        data: { ...datos, titulo: configuracion.titulo },
        width: configuracion.width ?? '480px',
        maxWidth: configuracion.maxWidth ?? '90vw',
        ariaLabel: configuracion.titulo,
        autoFocus: 'dialog',
      },
    );
    const resultado = await firstValueFrom(referencia.afterClosed());
    return resultado === true;
  }
}
