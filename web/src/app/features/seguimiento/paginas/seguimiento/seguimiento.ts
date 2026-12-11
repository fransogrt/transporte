import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { Cabecera } from '../../../../shared/common/cabecera/cabecera';
import { Footer } from '../../../../shared/common/footer/footer';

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
  templateUrl: './seguimiento.html',
  styleUrl: './seguimiento.scss',
})
export class Seguimiento {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly formulario = new FormGroup({
    numero: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_EXPEDICION)],
    }),
  });

  /** El resultado solo aparece tras una consulta; no se inventa un estado de la expedición. */
  protected readonly consultada = signal(false);

  constructor() {
    const numero = this.route.snapshot.queryParamMap.get('numero');
    if (!numero) {
      return;
    }

    this.formulario.controls.numero.setValue(numero.toUpperCase());
    if (this.formulario.valid) {
      this.consultada.set(true);
    }
  }

  protected consultar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const numero = this.formulario.controls.numero.value.trim().toUpperCase();
    this.formulario.controls.numero.setValue(numero);
    this.consultada.set(true);
    void this.router.navigate([], {
      queryParams: { numero },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }
}
