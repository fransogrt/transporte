import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  TemplateRef,
  afterEveryRender,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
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
  /**
   * La columna se ajusta a su contenido en vez de repartirse el ancho que sobra;
   * para valores cortos, como códigos y recuentos. Su encabezado no se parte en
   * líneas.
   */
  readonly ajuste?: 'contenido';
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

/**
 * Ancho, en rem, por debajo del cual la tabla apila sus filas: 16rem + 7rem por
 * columna, con 58rem como máximo. Las acciones de fila y la columna del código
 * piden unas 16rem en conjunto; cada columna más necesita su rótulo en versalitas
 * con su glifo de orden y, si es de texto, sitio para su valor. Es la misma escala
 * de umbrales que declara `tabla.scss` en `$minimas`.
 */
function umbralDeApilado(columnas: number): number {
  return Math.min(58, 16 + 7 * Math.max(1, columnas));
}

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
 *
 * En un contenedor estrecho apila sus filas: cada celda pasa a llevar su rótulo
 * y las acciones bajan al pie de la fila, de modo que ningún dato ni ninguna
 * acción queda fuera del lienzo. El umbral depende de cuántas columnas tenga y
 * lo decide CSS con una consulta de contenedor sobre el anfitrión.
 */
@Component({
  selector: 'tl-tabla',
  imports: [MatButton, MatPaginator, NgTemplateOutlet],
  providers: [{ provide: MatPaginatorIntl, useValue: paginadorEnEspanol() }],
  host: {
    '[style.containerName]': 'contenedor()',
    '[class.tl-tabla--quedan-datos]': 'quedanDatos()',
    '[class.tl-tabla--paginada]': 'hayPaginador()',
  },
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
  /** El contenido de la tabla es más ancho que la región y esta se desplaza. */
  protected readonly desplaza = signal(false);
  /** Queda contenido por ver a la derecha de la región. */
  protected readonly quedanDatos = signal(false);
  /** Última ordenación pedida, para invertirla aunque la pantalla aún no la haya aplicado. */
  private readonly ordenPedida = signal<OrdenTabla | null>(null);
  /** Ha terminado al menos una lectura. */
  private readonly leido = signal(false);
  protected readonly idAyuda = `tl-tabla-ayuda-${proximoId++}`;
  /** Identificador del texto de la ayuda: el botón lo cita como descripción mientras está abierta. */
  protected readonly idTextoAyuda = `${this.idAyuda}-texto`;
  private readonly region = viewChild.required<ElementRef<HTMLElement>>('region');
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  /**
   * Nombre del contenedor de anchura del anfitrión. Coincide con el de los
   * tramos de `tabla.scss`, de modo que la tabla se apila solo por debajo del
   * umbral que corresponde a su número de columnas.
   */
  protected readonly contenedor = computed(
    () => `tl-tabla-min-${umbralDeApilado(this.columnas().length)}rem`,
  );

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
    // El contenido cambia de ancho al leerse, al ordenarse o al cambiar de modo:
    // se mide con el DOM ya actualizado y, sin esperarlo, cuando cambia la ventana
    afterEveryRender(() => this.medir());
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      const elemento = this.region().nativeElement;
      const observador = new ResizeObserver(() => this.medir());
      observador.observe(elemento);
      observador.observe(elemento.querySelector('table')!);
      this.destroyRef.onDestroy(() => observador.disconnect());
    });
  }

  /**
   * La región es una parada de Tab solo cuando su contenido se desplaza: así el
   * teclado puede recorrerlo. Sin desplazamiento sigue recibiendo el foco cuando
   * la pantalla lo lleva hasta ella, sin añadir una parada vacía. Se vuelve a
   * medir al desplazarse, para que el degradado del borde diga la verdad.
   */
  protected medir(): void {
    const { scrollWidth, clientWidth, scrollLeft } = this.region().nativeElement;
    const desborda = scrollWidth - clientWidth > 1;
    this.desplaza.set(desborda);
    this.quedanDatos.set(desborda && scrollWidth - clientWidth - scrollLeft > 1);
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

  /**
   * Ayuda breve del encabezado ordenable: dice que ordena y, en la columna
   * vigente, en qué sentido, para que se sepa qué hace una pulsación antes de
   * hacerla.
   */
  protected tituloDeOrden(columna: ColumnaTabla<T>): string {
    const vigente = this.ordenVigente();
    if (!vigente || vigente.clave !== columna.clave) {
      return `Ordenar por ${columna.titulo}`;
    }
    const sentido = vigente.direccion === 'asc' ? 'ascendente' : 'descendente';
    return `Ordenado por ${columna.titulo}, ${sentido}. Pulsa para invertir el orden`;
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

  /** Cierra la ayuda abierta, si la hay: desde su cruz o con Escape. */
  protected cerrarAyuda(): void {
    this.ayudaAbierta.set(null);
  }

  /**
   * Cierra la ayuda desde su cruz o con Escape y devuelve el foco al botón que
   * la abre, porque el elemento que lo tenía desaparece con ella.
   */
  protected cerrarAyudaYVolver(indice: number): void {
    this.cerrarAyuda();
    afterNextRender(
      () =>
        this.region()
          .nativeElement.querySelectorAll('thead th')
          [indice]?.querySelector<HTMLButtonElement>('.c-tabla__ayuda')
          ?.focus(),
      { injector: this.injector },
    );
  }

  /** Un tamaño nuevo reinicia la página; el paginador cuenta desde cero. */
  protected alPaginar(evento: PageEvent): void {
    const pagina = evento.pageSize === this.tamanoPagina() ? evento.pageIndex + 1 : 1;
    this.cambioPagina.emit({ pagina, tamanoPagina: evento.pageSize });
  }
}
