import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';

import { Dialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';

export interface DatosDialogoBorrado {
  titulo: string;
  /** Nombre del elemento a borrar, citado en la pregunta. */
  nombre: string;
}

@Component({
  imports: [Dialogo, MatButton, MatDialogClose],
  templateUrl: './dialogo-borrado.html',
  styleUrl: './dialogo-borrado.scss',
})
export class DialogoBorrado {
  protected readonly data = inject<DatosDialogoBorrado>(MAT_DIALOG_DATA);
  private readonly referencia =
    inject<MatDialogRef<DialogoBorrado, boolean>>(MatDialogRef);

  protected borrar(): void {
    this.referencia.close(true);
  }
}
