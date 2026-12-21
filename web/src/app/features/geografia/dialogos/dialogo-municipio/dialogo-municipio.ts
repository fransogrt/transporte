import { Component, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { MatError, MatFormField, MatLabel, MatPrefix } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';

import { CatalogApi } from '../../../../api/catalog/catalog-api';
import { Comunidad, Municipio, Provincia } from '../../../../api/catalog/catalog.model';
import { Dialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { DescarteProtegido, falloDeGuardado, rechazarEnElCampo } from '../descarte-protegido';
import { FocoDelGuardado } from '../foco-del-guardado';

/** Datos de apertura del diálogo de municipio: alta vacía o edición de uno existente. */
export interface DatosDialogoMunicipio {
  titulo: string;
  modo: 'alta' | 'edicion';
  /** Comunidad y provincia de origen. */
  comunidad: Comunidad;
  provincia: Provincia;
  /** Municipio a editar; en alta no llega. */
  municipio?: Municipio;
}

/** Los tres dígitos propios del municipio: los dos de la provincia se anteponen solos. */
const PATRON_SUFIJO = /^\d{3}$/;

/** Feather «lock»: el prefijo de la provincia está fijo. */
const ICONO_CANDADO: readonly string[] = [
  'M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2z',
  'M7 11V7a5 5 0 0 1 10 0v4',
];

@Component({
  imports: [
    Dialogo,
    MatButton,
    MatDialogClose,
    MatError,
    MatFormField,
    MatInput,
    MatLabel,
    MatPrefix,
    MatSelect,
    MatOption,
    ReactiveFormsModule,
  ],
  templateUrl: './dialogo-municipio.html',
  styleUrl: './dialogo-municipio.scss',
})
export class DialogoMunicipio {
  protected readonly data = inject<DatosDialogoMunicipio>(MAT_DIALOG_DATA);
  private readonly referencia = inject<MatDialogRef<DialogoMunicipio, Municipio>>(MatDialogRef);
  private readonly catalogo = inject(CatalogApi);
  protected readonly descarte = new DescarteProtegido();
  protected readonly foco = new FocoDelGuardado();

  protected readonly iconoCandado = ICONO_CANDADO;
  /** Identificador de la nota que explica el código: es la descripción accesible del campo. */
  protected readonly idNota = 'dialogo-municipio-nota';
  protected readonly editando = this.data.modo === 'edicion';
  protected readonly guardando = signal(false);
  protected readonly errorServidor = signal('');
  protected readonly provincias = signal<Provincia[]>([]);
  protected readonly falloCarga = signal(false);
  private guardado = false;

  protected readonly formulario = new FormGroup({
    provincia: new FormControl(this.data.provincia.code, { nonNullable: true }),
    // En el alta son los tres dígitos propios, tras el prefijo fijo de la provincia
    codigo: new FormControl(this.data.municipio?.code ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_SUFIJO)],
    }),
    nombre: new FormControl(this.data.municipio?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(200)],
    }),
  });

  private readonly inicial = this.valor();

  constructor() {
    if (this.editando) {
      this.formulario.controls.codigo.disable();
      if (this.data.municipio?.canDelete) void this.cargarProvincias();
    }
  }

  protected async cargarProvincias(): Promise<void> {
    this.falloCarga.set(false);
    try {
      const provincias = await this.catalogo.provincias();
      this.provincias.set(provincias.sort((a, b) => a.name.localeCompare(b.name, 'es')));
    } catch {
      this.falloCarga.set(true);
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
    const { codigo, nombre, provincia } = this.formulario.getRawValue();
    try {
      // El código municipal incorpora automáticamente el prefijo provincial
      const codigoCompleto = this.editando ? codigo : `${this.data.provincia.code}${codigo}`;
      const municipio = this.data.municipio
        ? await this.catalogo.actualizarMunicipio(
            codigo,
            this.data.municipio.id,
            nombre,
            provincia === this.data.provincia.code ? undefined : provincia,
          )
        : await this.catalogo.crearMunicipio({
            code: codigoCompleto,
            name: nombre,
            provinceCode: this.data.provincia.code,
          });
      this.guardado = true;
      this.referencia.close(municipio);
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
