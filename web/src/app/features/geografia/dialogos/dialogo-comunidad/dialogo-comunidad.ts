import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';

import { CatalogApi } from '../../../../api/catalog/catalog-api';
import { Comunidad } from '../../../../api/catalog/catalog.model';
import { Dialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { DescarteProtegido, falloDeGuardado, rechazarEnElCampo } from '../descarte-protegido';
import { FocoDelGuardado } from '../foco-del-guardado';

/** Datos de apertura del diálogo de comunidad: alta vacía o edición de una existente. */
export interface DatosDialogoComunidad {
  titulo: string;
  modo: 'alta' | 'edicion';
  /** Comunidad a editar; en alta no llega. Su código INE queda fijo. */
  comunidad?: Comunidad;
}

/** El código INE de una comunidad son dos dígitos; los ceros iniciales cuentan. */
const PATRON_CODIGO = /^\d{2}$/;

@Component({
  imports: [
    Dialogo,
    MatButton,
    MatDialogClose,
    MatError,
    MatFormField,
    MatInput,
    MatLabel,
    ReactiveFormsModule,
  ],
  templateUrl: './dialogo-comunidad.html',
  styleUrl: './dialogo-comunidad.scss',
})
export class DialogoComunidad {
  protected readonly data = inject<DatosDialogoComunidad>(MAT_DIALOG_DATA);
  private readonly referencia = inject<MatDialogRef<DialogoComunidad, Comunidad>>(MatDialogRef);
  private readonly catalogo = inject(CatalogApi);
  protected readonly descarte = new DescarteProtegido();
  protected readonly foco = new FocoDelGuardado();

  protected readonly editando = this.data.modo === 'edicion';
  protected readonly guardando = signal(false);
  protected readonly errorServidor = signal('');
  private guardado = false;

  protected readonly formulario = new FormGroup({
    codigo: new FormControl(this.data.comunidad?.code ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_CODIGO)],
    }),
    nombre: new FormControl(this.data.comunidad?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(200)],
    }),
  });

  private readonly inicial = this.valor();

  constructor() {
    // Los códigos INE existentes no se modifican: al editar se muestran como texto
    // y el control queda deshabilitado, así un rechazo que lo señale va al aviso
    if (this.editando) {
      this.formulario.controls.codigo.disable();
    }
  }

  /** Protege los cambios sin guardar al cerrar por cualquiera de las vías. */
  puedeCerrarse(): boolean {
    if (this.guardado) {
      return true;
    }
    return this.descarte.permitirCierre(
      () => this.valor() !== this.inicial,
      () => this.guardando(),
      () => this.referencia.close(),
    );
  }

  /** Guarda solo al pulsar Guardar; el formulario se conserva si el servidor lo rechaza. */
  protected async guardar(): Promise<void> {
    if (this.guardando()) {
      return;
    }
    if (this.formulario.invalid) {
      this.formulario.markAllAsTouched();
      return;
    }
    // «Guardar» se deshabilita al enviar y un control deshabilitado suelta el foco:
    // antes de que ocurra, el foco se queda dentro del diálogo
    this.foco.alEmpezarAGuardar();
    this.guardando.set(true);
    this.errorServidor.set('');
    const { codigo, nombre } = this.formulario.getRawValue();
    try {
      const comunidad = this.editando
        ? await this.catalogo.renombrarComunidad(codigo, nombre)
        : await this.catalogo.crearComunidad({ code: codigo, name: nombre });
      this.guardado = true;
      this.referencia.close(comunidad);
    } catch (error) {
      const fallo = falloDeGuardado(error);
      // El rechazo se lee junto al campo que lo motivó; si no identifica ninguno, en el aviso
      this.errorServidor.set(rechazarEnElCampo(this.formulario, fallo) ? '' : fallo.mensaje);
      // Y el foco va a ese campo o, si no lo hay, al aviso
      this.foco.alSerRechazado(fallo);
    } finally {
      this.guardando.set(false);
    }
  }

  private valor(): string {
    return JSON.stringify(this.formulario.getRawValue());
  }
}
