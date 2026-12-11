import { Component, inject } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';

import { Cabecera } from '../../../../shared/common/cabecera/cabecera';
import { Footer } from '../../../../shared/common/footer/footer';

/** CIF español: letra, siete dígitos y dígito de control. */
const PATRON_CIF = /^[A-HJ-NP-SUVW]\d{7}[\dA-J]$/i;
/** IBAN español: ES, dos dígitos de control y veinte más, agrupados de cuatro. */
const PATRON_IBAN = /^ES\d{2}( ?\d{4}){5}$/i;

@Component({
  imports: [
    Cabecera,
    Footer,
    MatButton,
    MatError,
    MatFormField,
    MatInput,
    MatLabel,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './registro.html',
  styleUrl: './registro.scss',
})
export class Registro {
  private readonly router = inject(Router);

  protected readonly formulario = new FormGroup({
    empresa: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    cif: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_CIF)],
    }),
    iban: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_IBAN)],
    }),
    contrasena: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)],
    }),
  });

  /** El servidor será la autoridad (200 registra, 422 no); mientras no haya API, se simula el alta. */
  protected registrar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    void this.router.navigate(['/']);
  }
}
