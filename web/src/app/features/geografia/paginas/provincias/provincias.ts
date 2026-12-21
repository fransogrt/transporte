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
import { ActivatedRoute, RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { Title } from '@angular/platform-browser';
import { map } from 'rxjs';
import { takeUntilDestroyed, toObservable, toSignal } from '@angular/core/rxjs-interop';
import { mensajeErrorApi } from '../../../../api/api';
import { CatalogApi } from '../../../../api/catalog/catalog-api';
import { Comunidad, Provincia } from '../../../../api/catalog/catalog.model';
import { EstadoListado, EstadoTablaService } from '../../../../core/estado-tablas/estado-tablas';
import { buscarFilas, ordenarFilas } from '../../../../core/estado-tablas/consulta';
import { tituloDeLaPestana } from '../../../../core/titulo-documento/titulo-documento';
import { PanelTrabajador } from '../../../../shared/common/panel-trabajador/panel-trabajador';
import { MigaPan, MigasPan } from '../../../../shared/ui/componentes/migas-pan/migas-pan';
import {
  ColumnaTabla,
  OrdenTabla,
  PlantillaColumna,
  Tabla,
} from '../../../../shared/ui/componentes/tabla/tabla';
import { ConfirmacionService } from '../../../../shared/ui/dialogos/confirmacion/confirmacion-service';
import { DialogoNoDisponibleService } from '../../../../shared/ui/dialogos/dialogo-no-disponible/dialogo-no-disponible-service';
import { NotificacionService } from '../../../../shared/ui/dialogos/notificacion/notificacion-service';
import { DialogoProvinciaService } from '../../dialogos/dialogo-provincia/dialogo-provincia-service';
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

/** Estado inicial del listado: sin búsqueda y por código INE ascendente. */
const ESTADO_INICIAL: EstadoListado = {
  busqueda: '',
  pagina: 1,
  tamanoPagina: 10,
  orden: 'code',
  direccion: 'asc',
};

/** Valor de un campo para ordenar: una capital sin asignar ordena como vacía. */
const acceso = (provincia: Provincia, campo: string): string | number => {
  const valor = provincia[campo as 'code' | 'name' | 'capitalName' | 'zoneName' | 'childCount'];
  return valor === null ? '' : valor;
};

/**
 * Provincias de una comunidad. La búsqueda y la ordenación se hacen aquí,
 * sobre la lista completa de la comunidad, y su estado se conserva por
 * comunidad.
 */
@Component({
  imports: [
    MatButton,
    MatFormField,
    MatInput,
    MatLabel,
    MigasPan,
    PanelTrabajador,
    RouterLink,
    Tabla,
  ],
  templateUrl: './provincias.html',
})
export class Provincias {
  private readonly catalogo = inject(CatalogApi);
  private readonly ruta = inject(ActivatedRoute);
  private readonly datos = toSignal(this.ruta.data, { initialValue: this.ruta.snapshot.data });
  private readonly estados = inject(EstadoTablaService);
  private readonly dialogoProvincia = inject(DialogoProvinciaService);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly dialogoNoDisponible = inject(DialogoNoDisponibleService);

  protected readonly nombreTrabajador = NOMBRE_TRABAJADOR_EJEMPLO;
  protected readonly etiquetaMigas = ETIQUETA_MIGAS;
  protected readonly rutaGestion = RUTA_GESTION;

  private readonly codigoComunidad = toSignal(
    this.ruta.paramMap.pipe(map((params) => params.get('codigoComunidad') ?? '')),
    { initialValue: this.ruta.snapshot.paramMap.get('codigoComunidad') ?? '' },
  );

  /** Estado del listado, propio de la comunidad y conservado en la pestaña. */
  protected readonly estado = computed(() =>
    this.estados.obtener<EstadoListado>(
      `gestion-territorial:provincias:${this.codigoComunidad()}`,
      ESTADO_INICIAL,
    ),
  );

  private readonly comunidad = signal<Comunidad | null>(null);
  private readonly provincias = signal<readonly Provincia[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  private readonly foco = new FocoDelListado();
  private readonly documento = inject(Title);

  private readonly enlaceNombre =
    viewChild.required<TemplateRef<PlantillaColumna<Provincia>>>('enlaceNombre');
  private readonly accionesFila =
    viewChild.required<TemplateRef<PlantillaColumna<Provincia>>>('accionesFila');
  private readonly buscador = viewChild.required<ElementRef<HTMLInputElement>>('buscador');

  /** Lo que cada fila explica sobre su eliminación, antes de pulsar «Eliminar». */
  protected readonly seElimina = seElimina;
  protected readonly motivoDeEliminacion = motivoDeEliminacion;
  protected readonly idDelMotivo = idDelMotivo;

  /** Solo el nombre de la provincia enlaza: lleva a sus municipios. */
  protected readonly columnas = computed<readonly ColumnaTabla<Provincia>[]>(() => [
    {
      titulo: 'Código INE',
      valor: (provincia) => provincia.code,
      clase: 'c-tabla__codigo',
      clave: 'code',
      ajuste: 'contenido',
      ayuda: AYUDA_INE.provincia,
    },
    { titulo: 'Provincia', clave: 'name', plantilla: this.enlaceNombre() },
    { titulo: 'Capital', valor: (provincia) => provincia.capitalName ?? '—', clave: 'capitalName' },
    {
      titulo: 'Zona logística',
      valor: (provincia) => `${provincia.zoneName} (zona ${provincia.zoneId})`,
      clave: 'zoneName',
    },
    {
      titulo: 'Municipios',
      valor: (provincia) => String(provincia.childCount),
      clave: 'childCount',
      alineacion: 'derecha',
      ajuste: 'contenido',
    },
  ]);

  protected readonly visibles = computed(() =>
    ordenarFilas(
      buscarFilas(
        this.provincias(),
        this.estado().valor().busqueda,
        (provincia) => `${provincia.name} ${provincia.code} ${provincia.capitalName ?? ''}`,
      ),
      this.estado().valor(),
      acceso,
    ),
  );

  protected readonly orden = computed<OrdenTabla>(() => {
    const estado = this.estado().valor();
    return { clave: estado.orden, direccion: estado.direccion };
  });

  protected readonly acciones = computed(() => this.accionesFila());

  protected readonly migas = computed<readonly MigaPan[]>(() => [
    { etiqueta: 'Comunidades autónomas', ruta: RUTA_GESTION },
    { etiqueta: `Provincias de ${this.comunidad()?.name ?? this.codigoComunidad()}` },
  ]);

  protected readonly titulo = computed(() => {
    const comunidad = this.comunidad();
    return comunidad ? `Provincias de ${comunidad.name}` : 'Provincias';
  });

  /**
   * Recuento discreto bajo el título. Hasta leer la comunidad no hay nada que
   * contar: ni mientras carga ni si la lectura falló.
   */
  protected readonly recuento = computed(() => {
    if (this.provincias().length === 0 && (this.cargando() || this.error())) {
      return '';
    }
    const total = this.provincias().length;
    const visibles = this.visibles().length;
    if (visibles !== total) {
      return `${visibles} de ${total} provincias`;
    }
    return total === 1 ? '1 provincia' : `${total} provincias`;
  });

  /**
   * El listado se oculta cuando la lectura falla sin filas que mostrar: solo
   * queda el aviso con «Reintentar», sin un mensaje de vacío que diga lo
   * contrario. Mientras reintenta vuelve, para anunciar la carga, y las filas
   * ya leídas se conservan junto al aviso.
   */
  protected readonly listadoVisible = computed(
    () => this.cargando() || !this.error() || this.provincias().length > 0,
  );

  /** Sin búsqueda, el vacío describe a la comunidad; con ella, lo que no coincide. */
  protected readonly mensajeVacio = computed(() =>
    this.estado().valor().busqueda.trim() === ''
      ? 'Esta comunidad no tiene provincias.'
      : 'No hay provincias que coincidan con la búsqueda.',
  );

  /** El vacío de una búsqueda ofrece borrarla; el de la comunidad, no hay nada que borrar. */
  protected readonly accionDelVacio = computed(() =>
    this.estado().valor().busqueda.trim() === '' ? null : 'Borrar búsqueda',
  );

  protected readonly porCodigo = (provincia: Provincia): string => provincia.code;

  constructor() {
    toObservable(this.codigoComunidad)
      .pipe(takeUntilDestroyed())
      .subscribe(() => void this.cargar());
    // El nombre de la comunidad llega después de abrir la pantalla: la pestaña lo incorpora
    effect(() => this.documento.setTitle(tituloDeLaPestana(this.titulo())));
  }

  /** Lee la comunidad y sus provincias; el estado del listado no cambia. */
  protected async cargar(): Promise<void> {
    const codigo = this.codigoComunidad();
    this.cargando.set(true);
    try {
      const resuelta = this.datos()['territorio'] as { comunidad: Comunidad } | undefined;
      const [comunidad, provincias] = await Promise.all([
        resuelta ? Promise.resolve(resuelta.comunidad) : this.catalogo.comunidad(codigo),
        this.catalogo.provincias(codigo),
      ]);
      // Si la ruta cambió mientras cargaba, el resultado ya no es de esta pantalla
      if (codigo !== this.codigoComunidad()) {
        return;
      }
      this.comunidad.set(comunidad);
      this.provincias.set(provincias);
      this.error.set('');
    } catch (error) {
      if (codigo === this.codigoComunidad()) {
        this.error.set(mensajeErrorApi(error));
      }
    } finally {
      if (codigo === this.codigoComunidad()) {
        this.cargando.set(false);
      }
    }
  }

  protected alBuscar(evento: Event): void {
    this.estado().actualizar({ busqueda: (evento.target as HTMLInputElement).value });
  }

  /** Borra la búsqueda: vuelven todas las filas y el foco pasa al buscador. */
  protected borrarBusqueda(): void {
    this.estado().actualizar({ busqueda: '' });
    // El botón de borrar desaparece con el vacío: el foco se mueve antes de que ocurra
    this.buscador().nativeElement.focus();
  }

  protected alOrdenar(orden: OrdenTabla): void {
    this.estado().actualizar({ orden: orden.clave, direccion: orden.direccion });
  }

  /** Reintenta la lectura y, si vuelve el listado, lleva el foco hasta él: el aviso que lo tenía desaparece. */
  protected async reintentar(): Promise<void> {
    await this.cargar();
    if (!this.error()) {
      this.foco.alListado();
    }
  }

  protected noDisponible(accion: string): void {
    explicarNoDisponible(this.dialogoNoDisponible, accion);
  }

  protected async nueva(): Promise<void> {
    const comunidad = this.comunidad();
    if (!comunidad) {
      return;
    }
    // La provincia hereda la comunidad y nace sin capital
    const provincia = await this.dialogoProvincia.open(
      { titulo: 'Nueva provincia' },
      { modo: 'alta', comunidad },
    );
    if (provincia) {
      await this.hecho(`«${provincia.name}» se ha creado.`);
    }
  }

  protected async editar(provincia: Provincia): Promise<void> {
    const comunidad = this.comunidad();
    if (!comunidad) {
      return;
    }
    const guardada = await this.dialogoProvincia.open(
      { titulo: 'Editar provincia' },
      { modo: 'edicion', comunidad, provincia },
    );
    if (guardada) {
      await this.hecho(`«${guardada.name}» se ha actualizado.`);
    }
  }

  protected async eliminar(provincia: Provincia): Promise<void> {
    // La fila solo ofrece «Eliminar» donde el servidor lo permite
    if (!seElimina(provincia)) {
      return;
    }
    const confirmado = await this.confirmacion.open(
      { titulo: 'Eliminar provincia' },
      {
        mensaje: `¿Seguro que quieres eliminar «${provincia.name}»?`,
        detalle: 'Esta acción no se puede deshacer.',
        textoAceptar: 'Eliminar',
        peligrosa: true,
      },
    );
    if (!confirmado) {
      return;
    }
    try {
      await this.catalogo.eliminarProvincia(provincia.code);
      // La posición se toma antes de recargar: la fila aún está en el listado
      const posicion = this.visibles().findIndex((visible) => visible.code === provincia.code);
      await this.hecho(`«${provincia.name}» se ha eliminado.`);
      this.foco.trasEliminar(posicion, this.visibles().length);
    } catch (error) {
      this.notificaciones.error(mensajeErrorApi(error));
      await this.cargar();
    }
  }

  /** Tras una operación correcta, el listado se actualiza conservando su estado. */
  private async hecho(mensaje: string): Promise<void> {
    this.notificaciones.exito(mensaje);
    await this.cargar();
  }
}
