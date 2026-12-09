import { Component, inject } from '@angular/core';
import { MatButton } from '@angular/material/button';

import { Cabecera } from '../../../../shared/common/cabecera/cabecera';
import { DialogoDisponibilidadService } from '../../dialogos/dialogo-disponibilidad/dialogo-disponibilidad-service';

@Component({
  imports: [Cabecera, MatButton],
  templateUrl: './inicio.html',
})
export class Inicio {
  private readonly disponibilidad = inject(DialogoDisponibilidadService);

  protected abrirCotizador(): void {
    this.disponibilidad.open({ titulo: 'Calcular expedición' });
  }
}
