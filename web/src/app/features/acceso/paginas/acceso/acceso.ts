import { Component, computed, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatButtonToggle, MatButtonToggleGroup } from '@angular/material/button-toggle';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { ActivatedRoute, RouterLink } from '@angular/router';

import { Cabecera } from '../../../../shared/common/cabecera/cabecera';
import { Footer } from '../../../../shared/common/footer/footer';

type Perfil = 'cliente' | 'trabajador';

/** CIF español: letra, siete dígitos y dígito de control. */
const PATRON_CIF = /^[A-HJ-NP-SUVW]\d{7}[\dA-J]$/i;

@Component({
  imports: [
    Cabecera,
    Footer,
    MatButton,
    MatButtonToggle,
    MatButtonToggleGroup,
    MatError,
    MatFormField,
    MatInput,
    MatLabel,
    ReactiveFormsModule,
    RouterLink,
  ],
  templateUrl: './acceso.html',
  styleUrl: './acceso.scss',
})
export class Acceso {
  private readonly route = inject(ActivatedRoute);

  /** Los dos accesos comparten formulario, pero no identificador. */
  protected readonly perfil = signal<Perfil>(
    this.route.snapshot.queryParamMap.get('perfil') === 'trabajador' ? 'trabajador' : 'cliente',
  );

  protected readonly titulo = computed(() =>
    this.perfil() === 'cliente' ? 'Portal del cliente' : 'Acceso de trabajadores',
  );

  protected readonly formulario = new FormGroup({
    identificador: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_CIF)],
    }),
    contrasena: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  /** La autenticación no está conectada; el aviso evita simular una sesión. */
  protected readonly enviado = signal(false);

  constructor() {
    if (this.perfil() === 'trabajador') {
      this.aplicarValidadores();
    }
  }

  protected cambiarPerfil(perfil: Perfil): void {
    if (perfil === this.perfil()) {
      return;
    }

    this.perfil.set(perfil);
    this.enviado.set(false);
    this.formulario.controls.identificador.reset();
    this.aplicarValidadores();
  }

  protected entrar(): void {
    this.enviado.set(false);
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.enviado.set(true);
  }

  private aplicarValidadores(): void {
    const validador =
      this.perfil() === 'cliente' ? Validators.pattern(PATRON_CIF) : Validators.email;
    const identificador = this.formulario.controls.identificador;
    identificador.setValidators([Validators.required, validador]);
    identificador.updateValueAndValidity();
  }
}
