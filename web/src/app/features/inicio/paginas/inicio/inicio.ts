import { Component, inject } from '@angular/core';

import { Cabecera } from '../../../../shared/common/cabecera/cabecera';
import { Pie } from '../../../../shared/common/pie/pie';
import { DialogoDisponibilidadService } from '../../dialogos/dialogo-disponibilidad/dialogo-disponibilidad-service';

@Component({
  imports: [Cabecera, Pie],
  templateUrl: './inicio.html',
})
export class Inicio {
  private readonly disponibilidad = inject(DialogoDisponibilidadService);

  protected abrirCotizador(): void {
    this.disponibilidad.open({ titulo: 'Calcular expedición' });
  }
}
