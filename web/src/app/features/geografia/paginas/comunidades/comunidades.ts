import {
  Component,
  ElementRef,
  TemplateRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';
import { MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';

import { mensajeErrorApi } from '../../../../api/api';
import { CatalogApi } from '../../../../api/catalog/catalog-api';
import { Comunidad } from '../../../../api/catalog/catalog.model';
import { EstadoListado, EstadoTablaService } from '../../../../core/estado-tablas/estado-tablas';
import { buscarFilas, ordenarFilas } from '../../../../core/estado-tablas/consulta';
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
import { DialogoComunidadService } from '../../dialogos/dialogo-comunidad/dialogo-comunidad-service';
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

const acceso = (comunidad: Comunidad, campo: string): string | number =>
  comunidad[campo as 'code' | 'name' | 'childCount'];

/**
 * Comunidades autónomas del catálogo. La búsqueda y la ordenación se hacen
 * aquí, sobre la lista completa, y su estado se conserva por listado.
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
  templateUrl: './comunidades.html',
})
export class Comunidades {
  private readonly catalogo = inject(CatalogApi);
  private readonly estados = inject(EstadoTablaService);
  private readonly dialogoComunidad = inject(DialogoComunidadService);
  private readonly confirmacion = inject(ConfirmacionService);
  private readonly notificaciones = inject(NotificacionService);
  private readonly dialogoNoDisponible = inject(DialogoNoDisponibleService);

  protected readonly nombreTrabajador = NOMBRE_TRABAJADOR_EJEMPLO;
  protected readonly etiquetaMigas = ETIQUETA_MIGAS;
  protected readonly rutaGestion = RUTA_GESTION;
  protected readonly migas: readonly MigaPan[] = [{ etiqueta: 'Comunidades autónomas' }];

  /** Estado del listado, conservado en la pestaña para este nivel. */
  protected readonly estado = this.estados.obtener(
    'gestion-territorial:comunidades',
    ESTADO_INICIAL,
  );
  private readonly comunidades = signal<readonly Comunidad[]>([]);
  protected readonly cargando = signal(false);
  protected readonly error = signal('');
  private readonly foco = new FocoDelListado();

  private readonly enlaceNombre =
    viewChild.required<TemplateRef<PlantillaColumna<Comunidad>>>('enlaceNombre');
  private readonly accionesFila =
    viewChild.required<TemplateRef<PlantillaColumna<Comunidad>>>('accionesFila');
  private readonly buscador = viewChild.required<ElementRef<HTMLInputElement>>('buscador');

  /** Lo que cada fila explica sobre su eliminación, antes de pulsar «Eliminar». */
  protected readonly seElimina = seElimina;
  protected readonly motivoDeEliminacion = motivoDeEliminacion;
  protected readonly idDelMotivo = idDelMotivo;

  /** Solo el nombre de la comunidad enlaza: lleva a sus provincias. */
  protected readonly columnas = computed<readonly ColumnaTabla<Comunidad>[]>(() => [
    {
      titulo: 'Código INE',
      valor: (comunidad) => comunidad.code,
      clase: 'c-tabla__codigo',
      clave: 'code',
      ajuste: 'contenido',
      ayuda: AYUDA_INE.comunidad,
    },
    { titulo: 'Comunidad autónoma', clave: 'name', plantilla: this.enlaceNombre() },
    {
      titulo: 'Provincias',
      valor: (comunidad) => String(comunidad.childCount),
      clave: 'childCount',
      alineacion: 'derecha',
      ajuste: 'contenido',
    },
  ]);

  /** Filas visibles: la búsqueda y la ordenación vigentes sobre el catálogo leído. */
  protected readonly visibles = computed(() =>
    ordenarFilas(
      buscarFilas(this.comunidades(), this.estado.valor().busqueda, (c) => `${c.name} ${c.code}`),
      this.estado.valor(),
      acceso,
    ),
  );

  protected readonly orden = computed<OrdenTabla>(() => ({
    clave: this.estado.valor().orden,
    direccion: this.estado.valor().direccion,
  }));

  protected readonly acciones = computed(() => this.accionesFila());

  /**
   * Recuento discreto bajo el título. Hasta leer el catálogo no hay nada que
   * contar: ni mientras carga ni si la lectura falló.
   */
  protected readonly recuento = computed(() => {
    if (this.comunidades().length === 0 && (this.cargando() || this.error())) {
      return '';
    }
    const total = this.comunidades().length;
    const visibles = this.visibles().length;
    if (visibles !== total) {
      return `${visibles} de ${total} comunidades`;
    }
    return total === 1 ? '1 comunidad' : `${total} comunidades`;
  });

  /**
   * El listado se oculta cuando la lectura falla sin filas que mostrar: solo
   * queda el aviso con «Reintentar», sin un mensaje de vacío que diga lo
   * contrario. Mientras reintenta vuelve, para anunciar la carga, y las filas
   * ya leídas se conservan junto al aviso.
   */
  protected readonly listadoVisible = computed(
    () => this.cargando() || !this.error() || this.comunidades().length > 0,
  );

  /** Sin búsqueda, el vacío describe al catálogo; con ella, lo que no coincide. */
  protected readonly mensajeVacio = computed(() =>
    this.estado.valor().busqueda.trim() === ''
      ? 'El catálogo no tiene comunidades.'
      : 'No hay comunidades que coincidan con la búsqueda.',
  );

  /** El vacío de una búsqueda ofrece borrarla; el del catálogo, no hay nada que borrar. */
  protected readonly accionDelVacio = computed(() =>
    this.estado.valor().busqueda.trim() === '' ? null : 'Borrar búsqueda',
  );

  protected readonly porCodigo = (comunidad: Comunidad): string => comunidad.code;

  constructor() {
    void this.cargar();
  }

  /** Lee el catálogo; el estado del listado no cambia. */
  protected async cargar(): Promise<void> {
    this.cargando.set(true);
    try {
      this.comunidades.set(await this.catalogo.comunidades());
      this.error.set('');
    } catch (error) {
      this.error.set(mensajeErrorApi(error));
    } finally {
      this.cargando.set(false);
    }
  }

  protected alBuscar(evento: Event): void {
    this.estado.actualizar({ busqueda: (evento.target as HTMLInputElement).value });
  }

  /** Borra la búsqueda: vuelven todas las filas y el foco pasa al buscador. */
  protected borrarBusqueda(): void {
    this.estado.actualizar({ busqueda: '' });
    // El botón de borrar desaparece con el vacío: el foco se mueve antes de que ocurra
    this.buscador().nativeElement.focus();
  }

  protected alOrdenar(orden: OrdenTabla): void {
    this.estado.actualizar({ orden: orden.clave, direccion: orden.direccion });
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
    const comunidad = await this.dialogoComunidad.open(
      { titulo: 'Nueva comunidad' },
      { modo: 'alta' },
    );
    if (comunidad) {
      await this.hecho(`«${comunidad.name}» se ha creado.`);
    }
  }

  protected async editar(comunidad: Comunidad): Promise<void> {
    const guardada = await this.dialogoComunidad.open(
      { titulo: 'Editar comunidad' },
      { modo: 'edicion', comunidad },
    );
    if (guardada) {
      await this.hecho(`«${guardada.name}» se ha actualizado.`);
    }
  }

  protected async eliminar(comunidad: Comunidad): Promise<void> {
    // La fila solo ofrece «Eliminar» donde el servidor lo permite
    if (!seElimina(comunidad)) {
      return;
    }
    const confirmado = await this.confirmacion.open(
      { titulo: 'Eliminar comunidad' },
      {
        mensaje: `¿Seguro que quieres eliminar «${comunidad.name}»?`,
        detalle: 'Esta acción no se puede deshacer.',
        textoAceptar: 'Eliminar',
        peligrosa: true,
      },
    );
    if (!confirmado) {
      return;
    }
    try {
      await this.catalogo.eliminarComunidad(comunidad.code);
      // La posición se toma antes de recargar: la fila aún está en el listado
      const posicion = this.visibles().findIndex((visible) => visible.code === comunidad.code);
      await this.hecho(`«${comunidad.name}» se ha eliminado.`);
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
