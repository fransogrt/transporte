import { Component, computed, inject, signal } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatOption, MatSelect } from '@angular/material/select';

import { Municipio } from '../../../../api/catalog/catalog.model';
import { PanelTrabajador } from '../../../../shared/common/panel-trabajador/panel-trabajador';
import { Tabla, ColumnaTabla } from '../../../../shared/ui/componentes/tabla/tabla';
import { DialogoNoDisponibleService } from '../../../../shared/ui/dialogos/dialogo-no-disponible/dialogo-no-disponible-service';
import { DialogoBorradoService } from '../../dialogos/dialogo-borrado/dialogo-borrado-service';
import { DialogoMunicipioService } from '../../dialogos/dialogo-municipio/dialogo-municipio-service';
import { MUNICIPIOS_EJEMPLO, PROVINCIAS_EJEMPLO } from './datos-ejemplo';

/** La persona trabajadora del ejemplo, hasta que exista sesión. */
const NOMBRE_TRABAJADOR_EJEMPLO = 'Carmen Sanchis Ferrer';

/** Compara sin mayúsculas ni tildes, para que la búsqueda tolere ambas formas. */
function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

@Component({
  imports: [
    MatButton,
    MatFormField,
    MatInput,
    MatLabel,
    MatOption,
    MatSelect,
    PanelTrabajador,
    Tabla,
  ],
  templateUrl: './municipios.html',
  styleUrl: './municipios.scss',
})
export class Municipios {
  private readonly dialogoMunicipio = inject(DialogoMunicipioService);
  private readonly dialogoBorrado = inject(DialogoBorradoService);
  private readonly dialogoNoDisponible = inject(DialogoNoDisponibleService);

  protected readonly nombreTrabajador = NOMBRE_TRABAJADOR_EJEMPLO;
  protected readonly provincias = PROVINCIAS_EJEMPLO;

  /** El catálogo de la vista: copia editable de los datos de ejemplo, en memoria. */
  private readonly catalogo = signal<Municipio[]>(MUNICIPIOS_EJEMPLO.map((m) => ({ ...m })));

  protected readonly provinciaFiltro = signal('');
  protected readonly busqueda = signal('');
  protected readonly aviso = signal('');

  /** El listado aplica el filtro de provincia y la búsqueda de nombre sobre el catálogo. */
  protected readonly filtrados = computed(() => {
    const provincia = this.provinciaFiltro();
    const consulta = normalizar(this.busqueda().trim());
    return this.catalogo().filter(
      (municipio) =>
        (provincia === '' || municipio.provinceCode === provincia) &&
        (consulta === '' || normalizar(municipio.name).includes(consulta)),
    );
  });

  /** Tamaño completo del catálogo, para el recuento junto al listado. */
  protected readonly totalMunicipios = computed(() => this.catalogo().length);

  /** Columnas del listado; las acciones van aparte, como plantilla de la vista. */
  protected readonly columnas: readonly ColumnaTabla<Municipio>[] = [
    { titulo: 'Código INE', valor: (municipio) => municipio.code, clase: 'c-tabla__codigo' },
    { titulo: 'Nombre', valor: (municipio) => municipio.name },
    { titulo: 'Provincia', valor: (municipio) => this.provinciaDe(municipio.provinceCode) },
  ];

  protected readonly porCodigo = (municipio: Municipio) => municipio.code;

  protected provinciaDe(codigo: string): string {
    return PROVINCIAS_EJEMPLO.find((provincia) => provincia.code === codigo)?.name ?? codigo;
  }

  protected alBuscar(entrada: Event): void {
    this.busqueda.set((entrada.target as HTMLInputElement).value);
  }

  protected async nuevoMunicipio(): Promise<void> {
    this.limpiarAviso();
    const resultado = await this.dialogoMunicipio.open({ titulo: 'Nuevo municipio' }, {
      modo: 'alta',
      provincias: PROVINCIAS_EJEMPLO,
      codigosExistentes: this.catalogo().map((municipio) => municipio.code),
    });
    if (!resultado) {
      return;
    }

    // El catálogo se mantiene ordenado por código INE ascendente
    this.catalogo.update((municipios) =>
      [...municipios, resultado].sort((a, b) => a.code.localeCompare(b.code)),
    );
    this.aviso.set(
      `«${resultado.name}» se ha añadido a los datos de ejemplo; nada se ha guardado en el servidor.`,
    );
  }

  protected async editarMunicipio(municipio: Municipio): Promise<void> {
    this.limpiarAviso();
    const resultado = await this.dialogoMunicipio.open({ titulo: 'Editar municipio' }, {
      modo: 'edicion',
      provincias: PROVINCIAS_EJEMPLO,
      municipio,
      codigosExistentes: this.catalogo().map((m) => m.code),
    });
    if (!resultado) {
      return;
    }

    this.catalogo.update((municipios) =>
      municipios.map((actual) => (actual.code === municipio.code ? resultado : actual)),
    );
    this.aviso.set(
      `Se han actualizado los datos de ejemplo de «${resultado.name}»; nada se ha guardado en el servidor.`,
    );
  }

  protected async borrarMunicipio(municipio: Municipio): Promise<void> {
    this.limpiarAviso();
    const motivo = this.motivoDeBorrado(municipio);
    if (motivo !== '') {
      this.aviso.set(`«${municipio.name}» no se puede borrar: ${motivo}.`);
      return;
    }

    const confirmado = await this.dialogoBorrado.open(
      { titulo: 'Borrar municipio' },
      { nombre: municipio.name },
    );
    if (!confirmado) {
      return;
    }

    this.catalogo.update((municipios) =>
      municipios.filter((actual) => actual.code !== municipio.code),
    );
    this.aviso.set(
      `«${municipio.name}» se ha eliminado de los datos de ejemplo; nada se ha borrado en el servidor.`,
    );
  }

  /**
   * Las secciones del panel sin pantalla están en construcción y «Salir» no
   * tiene sesión que cerrar: cada una se explica en un diálogo, aparte del
   * aviso que dan las operaciones del catálogo.
   */
  protected mostrarNoDisponible(accion: string): void {
    const sinSesion = accion === 'Salir';
    this.dialogoNoDisponible.open(
      { titulo: sinSesion ? 'Salir no está disponible' : `«${accion}» está en construcción` },
      {
        mensaje: sinSesion
          ? 'No hay ninguna sesión iniciada; todavía no es posible cerrar sesión.'
          : 'Esta sección todavía no está disponible en el panel del trabajador.',
      },
    );
  }

  /**
   * El catálogo solo permite borrar municipios sin papeles: la capital de
   * provincia y el centro de zona exigen primero cambiar esa asignación.
   */
  private motivoDeBorrado(municipio: Municipio): string {
    const provincia = PROVINCIAS_EJEMPLO.find((p) => p.code === municipio.provinceCode);
    const motivos: string[] = [];
    if (provincia?.capitalCode === municipio.code) {
      motivos.push('la capital de su provincia');
    }
    if (provincia?.zoneCenterCode === municipio.code) {
      motivos.push('el centro de su zona logística');
    }
    return motivos.length === 0 ? '' : `es ${motivos.join(' y ')}`;
  }

  private limpiarAviso(): void {
    this.aviso.set('');
  }
}
