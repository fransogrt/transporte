import { Component, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';

import { DialogoDisponibilidadService } from '../../../inicio/dialogos/dialogo-disponibilidad/dialogo-disponibilidad-service';
import { Cabecera } from '../../../../shared/common/cabecera/cabecera';
import { Footer } from '../../../../shared/common/footer/footer';

const NOMBRE_EJEMPLO = 'Fábrica Hermanos García S.L.';
const IBAN_EJEMPLO = 'ES91 2100 0418 4502 0005 1332';
const CIF_EJEMPLO = 'B46987654';
const EMAIL_EJEMPLO = 'administracion@fhgarcia.es';
const TELEFONO_EJEMPLO = '963 246 850';
const PATRON_IBAN = /^ES\d{2}( ?\d{4}){5}$/i;
const PATRON_TELEFONO = /^[+0-9][0-9 ]{7,14}$/;

/** Validación de los dígitos de control IBAN, sin perder el formato español mostrado. */
function ibanEspanolValido(control: AbstractControl): { iban: true } | null {
  const iban = String(control.value).replace(/\s/g, '').toUpperCase();
  if (!/^ES\d{22}$/.test(iban)) {
    return { iban: true };
  }
  const reorganizado = `${iban.slice(4)}1428${iban.slice(2, 4)}`;
  let resto = 0;
  for (const digito of reorganizado) {
    resto = (resto * 10 + Number(digito)) % 97;
  }
  return resto === 1 ? null : { iban: true };
}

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
  ],
  templateUrl: './mis-datos.html',
  styleUrl: './mis-datos.scss',
})
export class MisDatos {
  private readonly disponibilidad = inject(DialogoDisponibilidadService);

  protected readonly nombreCliente = NOMBRE_EJEMPLO;
  protected readonly correoCliente = EMAIL_EJEMPLO;
  protected readonly aviso = signal('');
  protected readonly avisoNavegacion = signal('');
  protected readonly formulario = new FormGroup({
    nombre: new FormControl(NOMBRE_EJEMPLO, {
      nonNullable: true,
      validators: [Validators.required],
    }),
    // El CIF se muestra para consulta, pero el cliente no puede editarlo
    cif: new FormControl(CIF_EJEMPLO, { nonNullable: true }),
    email: new FormControl(EMAIL_EJEMPLO, {
      nonNullable: true,
      validators: [Validators.required, Validators.email],
    }),
    telefono: new FormControl(TELEFONO_EJEMPLO, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_TELEFONO)],
    }),
    iban: new FormControl(IBAN_EJEMPLO, {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_IBAN), ibanEspanolValido],
    }),
  });

  protected guardar(): void {
    this.aviso.set('');
    this.avisoNavegacion.set('');
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    this.aviso.set(
      'Los cambios no se han guardado: la cuenta de cliente todavía no está conectada.',
    );
  }

  protected cancelar(): void {
    this.formulario.reset({
      nombre: NOMBRE_EJEMPLO,
      cif: CIF_EJEMPLO,
      email: EMAIL_EJEMPLO,
      telefono: TELEFONO_EJEMPLO,
      iban: IBAN_EJEMPLO,
    });
    this.avisoNavegacion.set('');
    this.aviso.set('Se han descartado los cambios de esta vista de ejemplo.');
  }

  protected mostrarNoDisponible(accion: string, enCabecera = false): void {
    const mensaje =
      accion === 'Salir'
        ? 'No hay ninguna sesión iniciada; todavía no es posible cerrar sesión.'
        : `${accion} todavía no está disponible en la cuenta de cliente.`;
    this.aviso.set(enCabecera ? '' : mensaje);
    this.avisoNavegacion.set(enCabecera ? mensaje : '');
  }

  protected abrirCotizador(): void {
    this.disponibilidad.open({ titulo: 'Calcular expedición' });
  }
}
