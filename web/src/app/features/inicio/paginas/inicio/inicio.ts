import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { Cabecera } from '../../../../shared/common/cabecera/cabecera';
import { Footer } from '../../../../shared/common/footer/footer';
import { DialogoDisponibilidadService } from '../../dialogos/dialogo-disponibilidad/dialogo-disponibilidad-service';

/** Número de expedición: TLV seguido de seis dígitos. */
const PATRON_EXPEDICION = /^TLV-\d{6}$/i;

@Component({
  imports: [
    Cabecera,
    Footer,
    MatButton,
    MatError,
    MatFormField,
    MatHint,
    MatInput,
    MatLabel,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './inicio.html',
  styleUrl: './inicio.scss',
})
export class Inicio {
  private readonly disponibilidad = inject(DialogoDisponibilidadService);
  private readonly router = inject(Router);

  protected readonly formulario = new FormGroup({
    numero: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_EXPEDICION)],
    }),
  });

  protected abrirCotizador(): void {
    this.disponibilidad.open({ titulo: 'Calcular expedición' });
  }

  /** Lleva el número al buscador de seguimiento; allí se consulta la expedición. */
  protected buscarExpedicion(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const numero = this.formulario.controls.numero.value.trim().toUpperCase();
    void this.router.navigate(['/seguimiento'], { queryParams: { numero } });
  }
}
