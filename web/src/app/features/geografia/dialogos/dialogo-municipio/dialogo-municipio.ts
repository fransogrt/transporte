import { Component, inject } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
  ValidatorFn,
} from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';

import { Municipio, Provincia } from '../../../../api/catalog/catalog.model';
import { Dialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';

/** Datos de apertura del diálogo de municipios: alta vacía o edición de uno existente. */
export interface DatosDialogoMunicipio {
  titulo: string;
  modo: 'alta' | 'edicion';
  provincias: readonly Provincia[];
  /** Municipio a editar; en alta no llega. Su código y provincia quedan fijos. */
  municipio?: Municipio;
  /** Códigos INE ya usados para rechazar duplicados en el alta. */
  codigosExistentes?: readonly string[];
}

/** El código INE de cinco dígitos no puede repetir uno ya usado; en edición se excluye el propio. */
function codigoUnico(existentes: readonly string[], codigoPropio?: string): ValidatorFn {
  return (control: AbstractControl): { unico: true } | null => {
    const codigo = String(control.value ?? '');
    if (!/^\d{5}$/.test(codigo)) {
      return null;
    }
    return codigo !== codigoPropio && existentes.includes(codigo) ? { unico: true } : null;
  };
}

@Component({
  imports: [
    Dialogo,
    MatButton,
    MatDialogClose,
    MatError,
    MatFormField,
    MatInput,
    MatLabel,
    MatOption,
    MatSelect,
    ReactiveFormsModule,
  ],
  templateUrl: './dialogo-municipio.html',
  styleUrl: './dialogo-municipio.scss',
})
export class DialogoMunicipio {
  protected readonly data = inject<DatosDialogoMunicipio>(MAT_DIALOG_DATA);
  private readonly referencia =
    inject<MatDialogRef<DialogoMunicipio, Municipio>>(MatDialogRef);

  protected readonly editando = this.data.modo === 'edicion';

  protected readonly formulario = new FormGroup({
    codigo: new FormControl(this.data.municipio?.code ?? '', {
      nonNullable: true,
      validators: [
        Validators.required,
        Validators.pattern(/^\d{5}$/),
        codigoUnico(this.data.codigosExistentes ?? [], this.data.municipio?.code),
      ],
    }),
    nombre: new FormControl(this.data.municipio?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required],
    }),
    provincia: new FormControl(this.data.municipio?.provinceCode ?? '', {
      nonNullable: true,
      validators: [Validators.required],
    }),
  });

  constructor() {
    if (this.editando) {
      // La edición no cambia el código ni mueve el municipio de provincia
      this.formulario.controls.provincia.disable();
    }
  }

  protected guardar(): void {
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }

    const { codigo, nombre, provincia } = this.formulario.getRawValue();
    this.referencia.close({ code: codigo, name: nombre, provinceCode: provincia });
  }
}
