import {
  Component,
  ElementRef,
  TemplateRef,
  computed,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Title } from '@angular/platform-browser';
import { from, of, timer } from 'rxjs';

import {
  catchError,
  debounce,
  filter,
  finalize,
  map,
  pairwise,
  startWith,
  switchMap,
  tap,
} from 'rxjs/operators';

import { mensajeErrorApi } from '../../../../api/api';
import { CatalogApi } from '../../../../api/catalog/catalog-api';
import {
  CampoOrdenMunicipios,
  Comunidad,
  Municipio,
  nombreMunicipio,
  PaginaMunicipios,
  Provincia,
  SentidoOrden,
} from '../../../../api/catalog/catalog.model';
import { EstadoListado, EstadoTablaService } from '../../../../core/estado-tablas/estado-tablas';
import { tituloDeLaPestana } from '../../../../core/titulo-documento/titulo-documento';
import { PanelTrabajador } from '../../../../shared/common/panel-trabajador/panel-trabajador';
import { MigaPan, MigasPan } from '../../../../shared/ui/componentes/migas-pan/migas-pan';
import {
  ColumnaTabla,
  OrdenTabla,
  PaginaTabla,
  PlantillaColumna,
  Tabla,
} from '../../../../shared/ui/componentes/tabla/tabla';
import { ConfirmacionService } from '../../../../shared/ui/dialogos/confirmacion/confirmacion-service';
import { DialogoNoDisponibleService } from '../../../../shared/ui/dialogos/dialogo-no-disponible/dialogo-no-disponible-service';
import { NotificacionService } from '../../../../shared/ui/dialogos/notificacion/notificacion-service';
import { DialogoMunicipioService } from '../../dialogos/dialogo-municipio/dialogo-municipio-service';
import {
  AYUDA_INE,
  ETIQUETA_MIGAS,
  FocoDelListado,
  NOMBRE_TRABAJADOR_EJEMPLO,
  RUTA_GESTION,
  explicarNoDisponible,
  idDelMotivo,
  motivoDeEliminacion,
  seElimina,
} from '../pantalla';

/** Estado inicial: página de 10, sin búsqueda y por código INE ascendente. */
const ESTADO_INICIAL: EstadoListado = {
  busqueda: '',
  pagina: 1,
  tamanoPagina: 10,
  orden: 'code',
  direccion: 'asc',
};

/** Tamaños de página que ofrece el listado municipal. */
const TAMANOS_PAGINA: readonly number[] = [5, 10, 25, 50, 100];

/** Espera antes de consultar mientras se escribe la búsqueda. */
const ESPERA_BUSQUEDA = 300;

/**
 * Posición de la fila eliminada cuando, por ser la única de su página, el
 * listado retrocede a la anterior: la fila que pasa a ocupar su lugar es la
 * última de esa página.
 */
const POSICION_TRAS_RETROCEDER = Number.POSITIVE_INFINITY;

/** Foco que espera la lectura que sigue: el listado recuperado o la fila que sustituye a la eliminada. */
type FocoPendiente = 'listado' | { posicion: number } | null;

interface Consulta {
  provincia: string;
  busqueda: string;
  pagina: number;
  tamano: number;
  orden: CampoOrdenMunicipios;
  direccion: SentidoOrden;
  /** Cambia al pedir explícitamente otra lectura con la misma consulta. */
  refresco: number;
}

interface Resultado {
  pagina: PaginaMunicipios | null;
  error: string;
}

/** Un estado conservado podría no encajar ya con la consulta: lo devuelve a lo válido. */
function sanear(estado: EstadoListado): EstadoListado {
  return {
    ...estado,
    pagina: Number.isInteger(estado.pagina) && estado.pagina > 0 ? estado.pagina : 1,
    tamanoPagina: TAMANOS_PAGINA.includes(estado.tamanoPagina) ? estado.tamanoPagina : 10,
    orden: estado.orden === 'name' ? 'name' : 'code',
    direccion: estado.direccion === 'desc' ? 'desc' : 'asc',
  };
}

/**
 * Municipios de una provincia. La búsqueda, la ordenación y la paginación las
 * hace el servidor; la página solo conserva el estado de la consulta, propio de
 * la provincia, y descarta las respuestas de consultas ya superadas.
 */
@Component({
  imports: [MatButton, MatFormField, MatInput, MatLabel, MigasPan, PanelTrabajador, Tabla],
  templateUrl: './municipios.html',
})
export class Municipios {
  private readonly catalogo = inject(CatalogApi);
  private readonly ruta = inject(ActivatedRoute);
  private readonly estados = inject(EstadoTablaService);
  private readonly dialogoMunicipio = inject(DialogoMunicipioService);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly dialogoNoDisponible = inject(DialogoNoDisponibleService);

  protected readonly nombreTrabajador = NOMBRE_TRABAJADOR_EJEMPLO;
  protected readonly etiquetaMigas = ETIQUETA_MIGAS;
  protected readonly rutaGestion = RUTA_GESTION;
  protected readonly tamanosPagina = TAMANOS_PAGINA;

  private readonly params = toSignal(this.ruta.paramMap, {
    initialValue: this.ruta.snapshot.paramMap,
  });
  private readonly datos = toSignal(this.ruta.data, { initialValue: this.ruta.snapshot.data });
  protected readonly codigoComunidad = computed(() => this.params().get('codigoComunidad') ?? '');
  protected readonly codigoProvincia = computed(() => this.params().get('codigoProvincia') ?? '');

  /** Estado de la consulta, propio de la provincia y conservado en la pestaña. */
  protected readonly estado = computed(() =>
    this.estados.obtener<EstadoListado>(
      `gestion-territorial:municipios:${this.codigoProvincia()}`,
      ESTADO_INICIAL,
      { sanear },
    ),
  );

  private readonly refresco = signal(0);

  private readonly consulta = computed<Consulta>(() => {
    const estado = this.estado().valor();
    return {
      provincia: this.codigoProvincia(),
      busqueda: estado.busqueda.trim(),
      pagina: estado.pagina,
      tamano: estado.tamanoPagina,
      orden: estado.orden as CampoOrdenMunicipios,
      direccion: estado.direccion,
      refresco: this.refresco(),
    };
  });

  protected readonly cargando = signal(false);

  private readonly foco = new FocoDelListado();
  private readonly documento = inject(Title);
  private focoPendiente: FocoPendiente = null;

  /** Última página leída, con su provincia: la que se conserva si falla una recarga. */
  private leida: { provincia: string; pagina: PaginaMunicipios } | null = null;

  /** Página vigente del servidor, o el motivo por el que no llegó. */
  protected readonly resultado = toSignal(
    toObservable(this.consulta).pipe(
      startWith(undefined),
      pairwise(),
      // Solo la búsqueda espera mientras se escribe; paginar, ordenar o cambiar
      // de provincia consulta enseguida
      debounce(([anterior, actual]) =>
        anterior !== undefined &&
        actual !== undefined &&
        actual.provincia === anterior.provincia &&
        actual.refresco === anterior.refresco &&
        actual.busqueda !== anterior.busqueda
          ? timer(ESPERA_BUSQUEDA)
          : of(null),
      ),
      // La primera emisión no trae consulta anterior
      map(([, actual]) => actual),
      filter((consulta): consulta is Consulta => consulta !== undefined),
      // Cada consulta nueva abandona la anterior: su respuesta, si llega, se descarta
      switchMap((consulta) => {
        // El foco pendiente pertenece a esta lectura: se recoge al empezarla, así
        // no lo borra una lectura anterior cancelada ni sobrevive a esta
        const foco = this.focoPendiente;
        this.focoPendiente = null;
        this.cargando.set(true);
        return from(
          this.catalogo.paginaMunicipios({
            provinceCode: consulta.provincia,
            search: consulta.busqueda,
            page: consulta.pagina - 1,
            size: consulta.tamano,
            sort: consulta.orden,
            order: consulta.direccion,
          }),
        ).pipe(
          map((pagina): Resultado => ({ pagina, error: '' })),
          tap((resultado) => {
            if (resultado.pagina) {
              this.leida = { provincia: consulta.provincia, pagina: resultado.pagina };
            }
          }),
          // Si falla, las filas ya leídas de la provincia se conservan junto al aviso
          catchError((error: unknown): Resultado[] => [
            { pagina: this.filasConservadas(consulta.provincia), error: mensajeErrorApi(error) },
          ]),
          tap((resultado) => this.recogerFoco(foco, resultado)),
          finalize(() => this.cargando.set(false)),
        );
      }),
    ),
    { initialValue: null },
  );

  protected readonly filas = computed(() => this.resultado()?.pagina?.items ?? []);
  protected readonly total = computed(() => this.resultado()?.pagina?.totalElements ?? 0);
  protected readonly error = computed(() => this.resultado()?.error ?? '');

  /**
   * Recuento discreto bajo el título. Hasta leer una página no hay nada que
   * contar: ni mientras carga ni si la lectura falló.
   */
  protected readonly recuento = computed(() => {
    if (!this.resultado()?.pagina && (this.cargando() || this.error())) {
      return '';
    }
    const total = this.total();
    return total === 1 ? '1 municipio' : `${total} municipios`;
  });

  /**
   * El listado se oculta cuando la lectura falla sin filas que mostrar: solo
   * queda el aviso con «Reintentar», sin un mensaje de vacío que diga lo
   * contrario. Mientras reintenta vuelve, para anunciar la carga, y las filas
   * ya leídas se conservan junto al aviso.
   */
  protected readonly listadoVisible = computed(
    () => this.cargando() || !this.error() || this.filas().length > 0,
  );

  protected readonly orden = computed<OrdenTabla>(() => {
    const estado = this.estado().valor();
    return { clave: estado.orden, direccion: estado.direccion };
  });

  /** Los municipios no son enlaces: solo texto, con el motivo por el que no se puede eliminar. */
  protected readonly columnas = computed<readonly ColumnaTabla<Municipio>[]>(() => [
    {
      titulo: 'Código INE',
      valor: (municipio) => municipio.code,
      clase: 'c-tabla__codigo',
      clave: 'code',
      ajuste: 'contenido',
      ayuda: AYUDA_INE.municipio,
    },
    { titulo: 'Municipio', clave: 'name', plantilla: this.nombre() },
  ]);

  private readonly nombre =
    viewChild.required<TemplateRef<PlantillaColumna<Municipio>>>('nombreMunicipio');
  private readonly acciones =
    viewChild.required<TemplateRef<PlantillaColumna<Municipio>>>('accionesFila');
  private readonly buscador = viewChild.required<ElementRef<HTMLInputElement>>('buscador');

  protected readonly nombreVisible = nombreMunicipio;

  /** Lo que cada fila explica sobre su eliminación, antes de pulsar «Eliminar». */
  protected readonly seElimina = seElimina;
  protected readonly motivoDeEliminacion = motivoDeEliminacion;
  protected readonly idDelMotivo = (municipio: Municipio) =>
    `${idDelMotivo(municipio)}-${municipio.id}`;

  private readonly comunidad = signal<Comunidad | null>(null);
  private readonly provincia = signal<Provincia | null>(null);

  protected readonly migas = computed<readonly MigaPan[]>(() => [
    { etiqueta: 'Comunidades autónomas', ruta: RUTA_GESTION },
    {
      etiqueta: `Provincias de ${this.comunidad()?.name ?? this.codigoComunidad()}`,
      ruta: `${RUTA_GESTION}/${this.codigoComunidad()}`,
    },
    { etiqueta: `Municipios de ${this.provincia()?.name ?? this.codigoProvincia()}` },
  ]);

  protected readonly titulo = computed(() => {
    const provincia = this.provincia();
    return provincia ? `Municipios de ${provincia.name}` : 'Municipios';
  });

  protected readonly listo = computed(() => this.comunidad() !== null && this.provincia() !== null);

  /** Sin búsqueda, el vacío describe a la provincia; con ella, lo que no coincide. */
  protected readonly mensajeVacio = computed(() =>
    this.estado().valor().busqueda.trim() === ''
      ? 'Esta provincia no tiene municipios.'
      : 'No hay municipios que coincidan con la búsqueda.',
  );

  /** El vacío de una búsqueda ofrece borrarla; el de la provincia, no hay nada que borrar. */
  protected readonly accionDelVacio = computed(() =>
    this.estado().valor().busqueda.trim() === '' ? null : 'Borrar búsqueda',
  );

  protected readonly porId = (municipio: Municipio): string => String(municipio.id);

  constructor() {
    toObservable(this.codigoProvincia)
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.cargarCabecera());
    // El nombre de la provincia llega después de abrir la pantalla: la pestaña lo incorpora
    effect(() => this.documento.setTitle(tituloDeLaPestana(this.titulo())));
  }

  /** Nombres de la provincia y de su comunidad para las migas, el título y los diálogos. */
  private async cargarCabecera(): Promise<void> {
    const codigo = this.codigoProvincia();
    try {
      const resuelta = this.datos()['territorio'] as
        { comunidad: Comunidad; provincia: Provincia | null } | undefined;
      const provincia = resuelta?.provincia ?? (await this.catalogo.provincia(codigo));
      const comunidad =
        resuelta?.comunidad ?? (await this.catalogo.comunidad(provincia.communityCode));
      if (codigo === this.codigoProvincia()) {
        this.provincia.set(provincia);
        this.comunidad.set(comunidad);
      }
    } catch {
      // Fuera de la guarda, si falla una lectura, el listado conserva su aviso.
    }
  }

  /** Reintenta la lectura y, si vuelve el listado, lleva el foco hasta él: el aviso que lo tenía desaparece. */
  protected reintentar(): void {
    this.focoPendiente = 'listado';
    this.refresco.update((valor) => valor + 1);
  }

  /**
   * Las filas ya leídas de una provincia, que quedan en pantalla si falla una
   * recarga. De otra provincia no valen, porque no son sus municipios; sin
   * filas no hay nada que conservar y el fallo no debe decir que está vacía.
   */
  private filasConservadas(provincia: string): PaginaMunicipios | null {
    const leida = this.leida;
    return leida !== null && leida.provincia === provincia && leida.pagina.items.length > 0
      ? leida.pagina
      : null;
  }

  /**
   * El aviso de «Reintentar» y la fila eliminada desaparecen con la lectura
   * que los sustituye, y con ellos el elemento que tenía el foco: lo devuelve
   * al listado. Una lectura que vuelve a fallar deja el aviso, y el foco con él.
   */
  private recogerFoco(pendiente: FocoPendiente, resultado: Resultado): void {
    if (!pendiente || resultado.error) {
      return;
    }
    if (pendiente === 'listado') {
      this.foco.alListado();
    } else {
      this.foco.trasEliminar(pendiente.posicion, resultado.pagina?.items.length ?? 0);
    }
  }

  /** Cambiar la búsqueda reinicia la página. */
  protected alBuscar(evento: Event): void {
    this.estado().actualizar({ busqueda: (evento.target as HTMLInputElement).value, pagina: 1 });
  }

  /** Borra la búsqueda: vuelve a pedir la página sin filtro y el foco pasa al buscador. */
  protected borrarBusqueda(): void {
    this.estado().actualizar({ busqueda: '', pagina: 1 });
    // El botón de borrar desaparece con el vacío: el foco se mueve antes de que ocurra
    this.buscador().nativeElement.focus();
  }

  protected alOrdenar(orden: OrdenTabla): void {
    this.estado().actualizar({ orden: orden.clave, direccion: orden.direccion, pagina: 1 });
  }

  protected alPaginar(pagina: PaginaTabla): void {
    this.estado().actualizar({ pagina: pagina.pagina, tamanoPagina: pagina.tamanoPagina });
  }

  protected noDisponible(accion: string): void {
    explicarNoDisponible(this.dialogoNoDisponible, accion);
  }

  protected async nueva(): Promise<void> {
    if (!this.listo()) {
      return;
    }
    // El municipio hereda la provincia; su código incorpora el prefijo provincial
    const municipio = await this.dialogoMunicipio.open(
      { titulo: 'Nuevo municipio' },
      { modo: 'alta', comunidad: this.comunidad()!, provincia: this.provincia()! },
    );
    if (municipio) {
      this.notificaciones.exito(`«${nombreMunicipio(municipio)}» se ha creado.`);
      this.refresco.update((valor) => valor + 1);
    }
  }

  protected async editar(municipio: Municipio): Promise<void> {
    if (!this.listo()) {
      return;
    }
    const guardado = await this.dialogoMunicipio.open(
      {
        titulo: municipio.sameNameAndCode
          ? `Editar municipio · ID ${municipio.id}`
          : 'Editar municipio',
      },
      { modo: 'edicion', comunidad: this.comunidad()!, provincia: this.provincia()!, municipio },
    );
    if (guardado) {
      this.notificaciones.exito(`«${nombreMunicipio(guardado)}» se ha actualizado.`);
      if (guardado.provinceCode !== municipio.provinceCode) {
        this.refrescarTrasSalida(municipio);
      } else {
        this.refresco.update((valor) => valor + 1);
      }
    }
  }

  protected async eliminar(municipio: Municipio): Promise<void> {
    // La fila solo ofrece «Eliminar» donde el servidor lo permite, con la excepción de la última capital
    if (!seElimina(municipio)) {
      return;
    }
    const confirmado = await this.confirmacion.open(
      { titulo: municipio.lastCapital ? 'Eliminar la última capital' : 'Eliminar municipio' },
      {
        mensaje: municipio.lastCapital
          ? `«${nombreMunicipio(municipio)}» es la capital y el último municipio de «${this.provincia()?.name}». Al eliminarlo, la provincia se queda sin capital y sin municipios.`
          : `¿Seguro que quieres eliminar «${nombreMunicipio(municipio)}»?`,
        detalle: 'Esta acción no se puede deshacer.',
        textoAceptar: 'Eliminar',
        peligrosa: true,
      },
    );
    if (!confirmado) {
      return;
    }
    try {
      // La última capital exige la confirmación expresa que retira la capital en el servidor
      await this.catalogo.eliminarMunicipio(municipio.code, municipio.id, municipio.lastCapital);
      this.notificaciones.exito(`«${nombreMunicipio(municipio)}» se ha eliminado.`);
      this.refrescarTrasSalida(municipio);
    } catch (error) {
      this.notificaciones.error(mensajeErrorApi(error));
      this.reintentar();
    }
  }

  private refrescarTrasSalida(municipio: Municipio): void {
    // La posición se toma antes de releer: la fila aún está en la página
    const estado = this.estado();
    if (this.filas().length === 1 && estado.valor().pagina > 1) {
      // Si desaparece la última fila de una página, se recupera la anterior disponible
      this.focoPendiente = { posicion: POSICION_TRAS_RETROCEDER };
      estado.actualizar({ pagina: estado.valor().pagina - 1 });
    } else {
      this.focoPendiente = {
        posicion: this.filas().findIndex((fila) => fila.id === municipio.id),
      };
      this.refresco.update((valor) => valor + 1);
    }
  }
}
