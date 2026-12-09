import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';

import { Dialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';

export interface DatosDialogoDisponibilidad {
  titulo: string;
}

@Component({
  imports: [Dialogo],
  templateUrl: './dialogo-disponibilidad.html',
})
export class DialogoDisponibilidad {
  protected readonly data = inject<DatosDialogoDisponibilidad>(MAT_DIALOG_DATA);
}
