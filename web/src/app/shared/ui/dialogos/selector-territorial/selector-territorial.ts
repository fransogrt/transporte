import { Component, WritableSignal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatOption, MatSelect } from '@angular/material/select';

import { Dialogo } from '../../componentes/dialogo/dialogo';

/** Un nivel territorial con su código INE como texto y su nombre. */
export interface OpcionTerritorial {
  codigo: string;
  nombre: string;
}

/** Jerarquía confirmada en el selector: comunidad, provincia y municipio. */
export interface SeleccionTerritorial {
  comunidad: OpcionTerritorial;
  provincia: OpcionTerritorial;
  municipio: OpcionTerritorial;
}

/**
 * Consultas diferidas que necesita el diálogo: comunidades al abrir,
 * provincias al elegir comunidad y municipios al elegir provincia. Nunca
 * debe entregar el catálogo municipal completo del país. Si una consulta
 * falla, rechaza con un `Error` cuyo mensaje se puede mostrar; la
 * implementación real adapta la respuesta HTTP del catálogo.
 */
export interface ProveedorDatosTerritoriales {
  comunidades(): Promise<OpcionTerritorial[]>;
  provincias(codigoComunidad: string): Promise<OpcionTerritorial[]>;
  municipios(codigoProvincia: string): Promise<OpcionTerritorial[]>;
}

export interface DatosSelectorTerritorial {
  titulo: string;
  proveedor: ProveedorDatosTerritoriales;
}

/** Fase de la consulta de un nivel del selector. */
type FaseNivel = 'sinCargar' | 'cargando' | 'error' | 'listo';

interface EstadoNivel {
  fase: FaseNivel;
  opciones: OpcionTerritorial[];
  mensaje: string;
}

const NIVEL_SIN_CARGAR: EstadoNivel = { fase: 'sinCargar', opciones: [], mensaje: '' };

@Component({
  imports: [
    Dialogo,
    MatButton,
    MatDialogClose,
    MatFormField,
    MatLabel,
    MatOption,
    MatSelect,
    ReactiveFormsModule,
  ],
  templateUrl: './selector-territorial.html',
  styleUrl: './selector-territorial.scss',
})
export class SelectorTerritorial {
  protected readonly data = inject<DatosSelectorTerritorial>(MAT_DIALOG_DATA);
  private readonly referencia =
    inject<MatDialogRef<SelectorTerritorial, SeleccionTerritorial>>(MatDialogRef);

  protected readonly formulario = new FormGroup({
    comunidad: new FormControl('', { nonNullable: true }),
    provincia: new FormControl('', { nonNullable: true }),
    municipio: new FormControl('', { nonNullable: true }),
  });

  protected readonly comunidades = signal<EstadoNivel>(NIVEL_SIN_CARGAR);
  protected readonly provincias = signal<EstadoNivel>(NIVEL_SIN_CARGAR);
  protected readonly municipios = signal<EstadoNivel>(NIVEL_SIN_CARGAR);

  /** Solo se confirma con un municipio de la provincia actual. */
  protected readonly confirmable = signal(false);

  private readonly serieComunidades = { valor: 0 };
  private readonly serieProvincias = { valor: 0 };
  private readonly serieMunicipios = { valor: 0 };

  constructor() {
    this.formulario.controls.comunidad.disable();
    this.formulario.controls.provincia.disable();
    this.formulario.controls.municipio.disable();

    this.formulario.controls.comunidad.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.alElegirComunidad();
      this.actualizarConfirmable();
    });
    this.formulario.controls.provincia.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      this.alElegirProvincia();
      this.actualizarConfirmable();
    });
    this.formulario.controls.municipio.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.actualizarConfirmable());

    void this.cargarComunidades();
  }

  protected reintentarComunidades(): void {
    void this.cargarComunidades();
  }

  protected reintentarProvincias(): void {
    const codigo = this.formulario.controls.comunidad.value;
    if (codigo) {
      void this.cargarProvincias(codigo);
    }
  }

  protected reintentarMunicipios(): void {
    const codigo = this.formulario.controls.provincia.value;
    if (codigo) {
      void this.cargarMunicipios(codigo);
    }
  }

  /** Devuelve la jerarquía con sus códigos INE; solo si hay municipio elegido. */
  protected confirmar(): void {
    const comunidad = this.opcionElegida(
      this.comunidades(),
      this.formulario.controls.comunidad.value,
    );
    const provincia = this.opcionElegida(
      this.provincias(),
      this.formulario.controls.provincia.value,
    );
    const municipio = this.opcionElegida(
      this.municipios(),
      this.formulario.controls.municipio.value,
    );
    if (!comunidad || !provincia || !municipio) {
      return;
    }
    this.referencia.close({ comunidad, provincia, municipio });
  }

  private alElegirComunidad(): void {
    const codigo = this.formulario.controls.comunidad.value;
    if (!codigo) {
      return;
    }
    this.formulario.controls.provincia.reset('');
    this.formulario.controls.municipio.reset('');
    // No se lanza consulta nueva de municipios: hay que invalidar la que esté
    // en vuelo para que la respuesta de la provincia anterior no se aplique.
    this.serieMunicipios.valor++;
    this.municipios.set(NIVEL_SIN_CARGAR);
    this.formulario.controls.municipio.disable();
    void this.cargarProvincias(codigo);
  }

  private alElegirProvincia(): void {
    const codigo = this.formulario.controls.provincia.value;
    if (!codigo) {
      return;
    }
    this.formulario.controls.municipio.reset('');
    void this.cargarMunicipios(codigo);
  }

  private actualizarConfirmable(): void {
    const { comunidad, provincia, municipio } = this.formulario.getRawValue();
    this.confirmable.set(comunidad !== '' && provincia !== '' && municipio !== '');
  }

  private cargarComunidades(): Promise<void> {
    return this.consultarNivel(
      this.comunidades,
      this.serieComunidades,
      this.formulario.controls.comunidad,
      () => this.data.proveedor.comunidades(),
      'No se han podido cargar las comunidades.',
    );
  }

  private cargarProvincias(codigoComunidad: string): Promise<void> {
    return this.consultarNivel(
      this.provincias,
      this.serieProvincias,
      this.formulario.controls.provincia,
      () => this.data.proveedor.provincias(codigoComunidad),
      'No se han podido cargar las provincias.',
    );
  }

  private cargarMunicipios(codigoProvincia: string): Promise<void> {
    return this.consultarNivel(
      this.municipios,
      this.serieMunicipios,
      this.formulario.controls.municipio,
      () => this.data.proveedor.municipios(codigoProvincia),
      'No se han podido cargar los municipios.',
    );
  }

  /**
   * Consulta un nivel y aplica el resultado solo si sigue vigente: una
   * respuesta tardía de una selección anterior se descarta y no habilita
   * el control ni sustituye las opciones mostradas.
   */
  private async consultarNivel(
    estado: WritableSignal<EstadoNivel>,
    serie: { valor: number },
    control: FormControl<string>,
    consulta: () => Promise<OpcionTerritorial[]>,
    fallo: string,
  ): Promise<void> {
    serie.valor++;
    const numero = serie.valor;
    control.disable();
    estado.set({ fase: 'cargando', opciones: [], mensaje: '' });
    try {
      const opciones = await consulta();
      if (numero !== serie.valor) {
        return;
      }
      estado.set({ fase: 'listo', opciones, mensaje: '' });
      control.enable();
    } catch (error) {
      if (numero !== serie.valor) {
        return;
      }
      estado.set({ fase: 'error', opciones: [], mensaje: this.mensajeDeError(error, fallo) });
    }
  }

  /** El proveedor rechaza con un `Error` mostrable; cualquier otra cosa usa el fallo del nivel. */
  private mensajeDeError(error: unknown, fallo: string): string {
    return error instanceof Error && error.message.trim() !== '' ? error.message : fallo;
  }

  private opcionElegida(nivel: EstadoNivel, codigo: string): OpcionTerritorial | undefined {
    return nivel.opciones.find((opcion) => opcion.codigo === codigo);
  }
}
