import { Component, TemplateRef, computed, effect, input, output, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { MatButton } from '@angular/material/button';
import { MatPaginator, MatPaginatorIntl, PageEvent } from '@angular/material/paginator';

/** Una columna del listado: texto propio o plantilla de celda. */
export interface ColumnaTabla<T> {
  /** Encabezado de la columna. */
  readonly titulo: string;
  /** Texto de la celda para el valor directo de la fila. */
  readonly valor?: (fila: T) => string;
  /** Plantilla de celda para contenidos propios; recibe la fila como `$implicit`. */
  readonly plantilla?: TemplateRef<PlantillaColumna<T>>;
  /**
   * Clase extra aplicada a las celdas del cuerpo de esta columna. Por la
   * encapsulación de estilos, solo resulta en clases definidas en los
   * estilos de este componente o globales; las de una página no alcanzan
   * a las celdas.
   */
  readonly clase?: string;
  /** Clave con la que se ordena; sin ella, la columna no es ordenable. */
  readonly clave?: string;
  /** Explicación que muestra el icono de ayuda del encabezado. */
  readonly ayuda?: string;
  /** Alineación del encabezado y de las celdas; por defecto, a la izquierda. */
  readonly alineacion?: 'izquierda' | 'derecha';
}

/** Contexto de una plantilla de celda o de acciones: la fila completa. */
export interface PlantillaColumna<T> {
  $implicit: T;
}

/** Campo y sentido elegidos en un encabezado ordenable. */
export interface OrdenTabla {
  readonly clave: string;
  readonly direccion: 'asc' | 'desc';
}

/** Página pedida al paginador; la página empieza en uno. */
export interface PaginaTabla {
  readonly pagina: number;
  readonly tamanoPagina: number;
}

let proximoId = 0;

/** Textos del paginador en castellano. */
function paginadorEnEspanol(): MatPaginatorIntl {
  const textos = new MatPaginatorIntl();
  textos.itemsPerPageLabel = 'Filas por página';
  textos.nextPageLabel = 'Página siguiente';
  textos.previousPageLabel = 'Página anterior';
  textos.firstPageLabel = 'Primera página';
  textos.lastPageLabel = 'Última página';
  textos.getRangeLabel = (page, pageSize, length) => {
    if (length === 0 || pageSize === 0) {
      return '0';
    }
    const fin = Math.min((page + 1) * pageSize, length);
    return `${page * pageSize + 1}–${fin} de ${length}`;
  };
  return textos;
}

/**
 * Tabla de datos del sistema: encabezado con ayuda y ordenación opcionales,
 * celdas de texto o de plantilla, columna opcional de acciones al final,
 * indicador de carga, estado vacío con acción opcional y paginador. Es
 * independiente del backend y de las reglas territoriales: recibe las filas ya
 * buscadas, ordenadas y paginadas, y se limita a avisar de la página, de la
 * ordenación y de la acción del estado vacío que se piden.
 */
@Component({
  selector: 'tl-tabla',
  imports: [MatButton, MatPaginator, NgTemplateOutlet],
  providers: [{ provide: MatPaginatorIntl, useValue: paginadorEnEspanol() }],
  templateUrl: './tabla.html',
  styleUrl: './tabla.scss',
})
export class Tabla<T> {
  /** Columnas del listado, en orden, sin la columna de acciones. */
  readonly columnas = input.required<readonly ColumnaTabla<T>[]>();
  /** Filas a representar; el filtrado y el orden los aporta quien usa la tabla. */
  readonly filas = input<readonly T[]>([]);
  /** Nombre accesible de la región que permite desplazar la tabla. */
  readonly etiqueta = input.required<string>();
  /** Texto del cuerpo cuando no hay filas. */
  readonly mensajeVacio = input('No hay datos que mostrar.');
  /**
   * Etiqueta de una acción dentro del estado vacío, junto al mensaje; sin valor,
   * el vacío solo lleva el mensaje.
   */
  readonly textoAccionVacio = input<string | null>(null);
  /** Pide la acción del estado vacío; qué hace lo decide quien usa la tabla. */
  readonly accionVacio = output<void>();
  /** Plantilla de las acciones por fila; su columna se añade al final. */
  readonly plantillaAcciones = input<TemplateRef<PlantillaColumna<T>>>();
  /** Encabezado de la columna de acciones. */
  readonly etiquetaAcciones = input('Acciones');
  /** Identidad de cada fila para el seguimiento de `@for`; por defecto, la propia fila. */
  readonly rastrear = input<(fila: T) => unknown>((fila: T) => fila);
  /** Ordenación vigente; se marca en el encabezado de su columna. */
  readonly orden = input<OrdenTabla | null>(null);
  /** Pide ordenar por una columna; alterna el sentido si ya es la vigente. */
  readonly cambioOrden = output<OrdenTabla>();
  /** Mientras carga, marca la región como ocupada y muestra el indicador. */
  readonly cargando = input(false);
  /** Página actual, desde uno; sin valor, la tabla no lleva paginador. */
  readonly pagina = input<number | null>(null);
  readonly tamanoPagina = input(10);
  /** Filas que componden el listado completo. */
  readonly total = input(0);
  readonly tamanosPagina = input<readonly number[]>([5, 10, 25, 50, 100]);
  /** Pide otra página u otro tamaño de página; las filas las aporta quien usa la tabla. */
  readonly cambioPagina = output<PaginaTabla>();

  /** Índice de la columna cuya ayuda está abierta. */
  protected readonly ayudaAbierta = signal<number | null>(null);
  /** Última ordenación pedida, para invertirla aunque la pantalla aún no la haya aplicado. */
  private readonly ordenPedida = signal<OrdenTabla | null>(null);
  /** Ha terminado al menos una lectura. */
  private readonly leido = signal(false);
  protected readonly idAyuda = `tl-tabla-ayuda-${proximoId++}`;

  /**
   * Ordenación que se marca en el encabezado. Mientras carga una pantalla que
   * aún no tiene filas no hay nada ordenado; una vez leída, el orden vigente se
   * marca aunque la búsqueda no de resultados.
   */
  protected readonly ordenVigente = computed<OrdenTabla | null>(() =>
    this.cargando() && this.filas().length === 0 ? null : this.orden(),
  );

  /**
   * El paginador no aparece hasta la primera lectura; después se mantiene
   * aunque no haya filas, para que una recarga no destruya el control del
   * paginador que tiene el foco.
   */
  protected readonly hayPaginador = computed(
    () => this.pagina() !== null && !(this.cargando() && !this.leido()),
  );

  constructor() {
    // Dejar de cargar después de haber cargado termina una lectura. Si vuelve
    // a cargar antes de que este efecto lo vea, la anterior se canceló y no
    // cuenta como leída.
    let cargaba = false;
    effect(() => {
      const carga = this.cargando();
      if (cargaba && !carga) {
        this.leido.set(true);
      }
      cargaba = carga;
    });
  }

  protected columnasTotales(): number {
    return this.columnas().length + (this.plantillaAcciones() ? 1 : 0);
  }

  /** Estado accesible de una columna ordenable; las demás no lo declaran. */
  protected ordenAria(columna: ColumnaTabla<T>): 'ascending' | 'descending' | 'none' | null {
    if (!columna.clave) {
      return null;
    }
    const orden = this.ordenVigente();
    if (orden?.clave !== columna.clave) {
      return 'none';
    }
    return orden.direccion === 'asc' ? 'ascending' : 'descending';
  }

  protected alOrdenar(columna: ColumnaTabla<T>): void {
    if (!columna.clave) {
      return;
    }
    const actual = this.ordenPedida() ?? this.orden();
    const direccion =
      actual?.clave === columna.clave && actual.direccion === 'asc' ? 'desc' : 'asc';
    const pedido: OrdenTabla = { clave: columna.clave, direccion };
    this.ordenPedida.set(pedido);
    this.cambioOrden.emit(pedido);
  }

  /**
   * Abre o cierra la ayuda de una columna. Es un botón: sirve igual con ratón,
   * con teclado y en pantallas táctiles.
   */
  protected alternarAyuda(indice: number): void {
    this.ayudaAbierta.update((abierta) => (abierta === indice ? null : indice));
  }

  protected ayudaVisible(): string | null {
    const abierta = this.ayudaAbierta();
    return abierta === null ? null : (this.columnas()[abierta]?.ayuda ?? null);
  }

  /** Un tamaño nuevo reinicia la página; el paginador cuenta desde cero. */
  protected alPaginar(evento: PageEvent): void {
    const pagina = evento.pageSize === this.tamanoPagina() ? evento.pageIndex + 1 : 1;
    this.cambioPagina.emit({ pagina, tamanoPagina: evento.pageSize });
  }
}
