import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose } from '@angular/material/dialog';

import { Dialogo } from '../../componentes/dialogo/dialogo';

export interface DatosDialogoNoDisponible {
  titulo: string;
  /** Motivo por el que lo solicitado no está disponible, bajo el título. */
  mensaje: string;
}

@Component({
  imports: [Dialogo, MatButton, MatDialogClose],
  templateUrl: './dialogo-no-disponible.html',
  styleUrl: './dialogo-no-disponible.scss',
})
export class DialogoNoDisponible {
  protected readonly data = inject<DatosDialogoNoDisponible>(MAT_DIALOG_DATA);
}
