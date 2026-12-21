import {
  Component,
  DestroyRef,
  ElementRef,
  afterEveryRender,
  afterNextRender,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';

/** Trazados de un icono sobre la cuadrícula de 24 puntos, dibujados con trazo. */
type Icono = readonly string[];

/** Sección del panel; con `ruta` navega y sin ella avisa de que no está disponible. */
interface SeccionPanel {
  readonly etiqueta: string;
  readonly icono: Icono;
  /** Ruta de su pantalla; hasta que exista, la sección avisa de que no está disponible. */
  readonly ruta?: string;
}

/** Secciones del panel reunidas bajo un mismo rótulo, en su orden de la barra lateral. */
interface GrupoPanel {
  readonly titulo: string;
  readonly secciones: readonly SeccionPanel[];
  /** El grupo baja al pie, pegado al bloque de la persona trabajadora. */
  readonly alPie?: boolean;
}

// El proyecto no carga fuente de iconos: cada icono son trazados `d` sobre la
// cuadrícula de 24 puntos. Su geometría procede de Feather Icons (MIT, © 2013-2023
// Cole Bemis, https://feathericons.com) y de Lucide (ISC, © 2026 Lucide Icons and
// Contributors, https://lucide.dev), con las figuras convertidas a trazados y un
// trazo de 1,75 en lugar de 2. Cada constante indica su icono de origen.

/** Lucide «clipboard-list», sobre el portapapeles de Feather. */
const ICONO_PEDIDOS: Icono = [
  'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2',
  'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z',
  'M12 11h4',
  'M12 16h4',
  'M8 11h.01',
  'M8 16h.01',
];

/** Feather «truck». */
const ICONO_EXPEDICIONES: Icono = [
  'M3 3h11a2 2 0 0 1 2 2v11H1V5a2 2 0 0 1 2-2z',
  'M16 8h4l3 3v5h-7z',
  'M3 18.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
  'M16 18.5a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0',
];

/** Feather «users». */
const ICONO_CLIENTES: Icono = [
  'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2',
  'M5 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  'M23 21v-2a4 4 0 0 0-3-3.87',
  'M16 3.13a4 4 0 0 1 0 7.75',
];

/** Composición propia inspirada en «id-card» de Lucide. */
const ICONO_TRABAJADORES: Icono = [
  'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z',
  'M7 10a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  'M12 15a3 3 0 0 0-6 0',
  'M16 11h2',
  'M16 15h2',
];

/** Feather «tag». */
const ICONO_TARIFAS: Icono = [
  'M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z',
  'M7 7h.01',
];

/** Lucide «route». */
const ICONO_TRAMOS: Icono = [
  'M9 19h8.5a3.5 3.5 0 0 0 0-7h-11a3.5 3.5 0 0 1 0-7H15',
  'M15 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
  'M3 19a3 3 0 1 0 6 0a3 3 0 1 0-6 0',
];

/** Feather «map». */
const ICONO_GESTION_TERRITORIAL: Icono = ['M1 6v16l7-4 8 4 7-4V2l-7 4-8-4z', 'M8 2v16', 'M16 6v16'];

/** Contorno de «receipt-text» de Lucide, con las tres líneas igualadas. */
const ICONO_FACTURAS: Icono = [
  'M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1z',
  'M16 8H8',
  'M16 12H8',
  'M16 16H8',
];

/** Lucide «landmark». */
const ICONO_CUENTAS: Icono = [
  'M3 22h18',
  'M6 18v-7',
  'M10 18v-7',
  'M14 18v-7',
  'M18 18v-7',
  'M12 2l8 5H4z',
];

/** Feather «user». */
const ICONO_USUARIO: Icono = [
  'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2',
  'M8 7a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
];

/** Feather «log-out». */
const ICONO_SALIR: Icono = [
  'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4',
  'M16 17l5-5-5-5',
  'M21 12H9',
];

const GRUPOS: readonly GrupoPanel[] = [
  {
    titulo: 'Operación',
    secciones: [
      { etiqueta: 'Pedidos', icono: ICONO_PEDIDOS },
      { etiqueta: 'Expediciones', icono: ICONO_EXPEDICIONES },
      { etiqueta: 'Clientes', icono: ICONO_CLIENTES },
      { etiqueta: 'Trabajadores', icono: ICONO_TRABAJADORES },
    ],
  },
  {
    titulo: 'Catálogo',
    secciones: [
      { etiqueta: 'Tarifas', icono: ICONO_TARIFAS },
      { etiqueta: 'Tramos', icono: ICONO_TRAMOS },
      {
        etiqueta: 'Gestión territorial',
        icono: ICONO_GESTION_TERRITORIAL,
        ruta: '/gestion-territorial',
      },
    ],
  },
  {
    titulo: 'Administración',
    secciones: [
      { etiqueta: 'Facturas Recibidas', icono: ICONO_FACTURAS },
      { etiqueta: 'Cuentas', icono: ICONO_CUENTAS },
    ],
  },
  {
    titulo: 'Mi cuenta',
    secciones: [{ etiqueta: 'Mi usuario', icono: ICONO_USUARIO }],
    alPie: true,
  },
];

/**
 * Marco del panel del trabajador: barra lateral en azul profundo con la
 * marca, las secciones del panel agrupadas por rótulo y el bloque de la
 * persona trabajadora. El contenido de cada pantalla se proyecta en el cuerpo,
 * que es el contenido principal de la página y destino del enlace de salto:
 * así el primer foco de toda pantalla del panel evita la barra lateral.
 *
 * En pantallas estrechas la barra pasa a franja superior desplazable: al llegar,
 * al cambiar de sección activa y al cambiar el ancho de la franja, su pastilla
 * queda centrada y los bordes que esconden secciones se funden.
 */
@Component({
  selector: 'tl-panel-trabajador',
  imports: [RouterLink],
  templateUrl: './panel-trabajador.html',
  styleUrl: './panel-trabajador.scss',
})
export class PanelTrabajador {
  /** Grupos de secciones del panel, en su orden de la barra lateral. */
  protected readonly grupos = GRUPOS;

  /** Icono del botón de salida. */
  protected readonly iconoSalir = ICONO_SALIR;

  /** Etiqueta de la sección activa; marca el elemento actual de la navegación. */
  readonly activo = input('');
  /** Nombre de la persona trabajadora para el bloque inferior. */
  readonly nombreUsuario = input('');
  /** Emite la etiqueta de las secciones sin pantalla y de «Salir», sin sesión todavía. */
  readonly noDisponible = output<string>();

  /** La navegación esconde secciones antes de su borde izquierdo. */
  protected readonly escondeAntes = signal(false);
  /** La navegación esconde secciones tras su borde derecho. */
  protected readonly escondeDespues = signal(false);

  private readonly contenido = viewChild.required<ElementRef<HTMLElement>>('contenido');
  private readonly navegacion = viewChild.required<ElementRef<HTMLElement>>('navegacion');
  private readonly destroyRef = inject(DestroyRef);
  private revelada = '';

  constructor() {
    // Tras cada render: al llegar y al cambiar de sección activa, con la navegación ya
    // dibujada, y para medir sus bordes
    afterEveryRender(() => {
      if (this.activo() !== this.revelada) {
        this.revelada = this.activo();
        this.revelarActiva();
      }
      this.medirBordes();
    });
    afterNextRender(() => {
      if (typeof ResizeObserver === 'undefined') {
        return;
      }
      // Al cambiar el ancho de la navegación (girar el móvil, aparecer la barra de la
      // página) la sección activa vuelve a centrarse y los bordes se vuelven a medir
      const elemento = this.navegacion().nativeElement;
      const observador = new ResizeObserver(() => {
        this.revelarActiva();
        this.medirBordes();
      });
      observador.observe(elemento);
      this.destroyRef.onDestroy(() => observador.disconnect());
    });
  }

  /**
   * Lleva el foco al contenido principal. El enlace no se sigue: la aplicación
   * declara `<base href="/">` y un enlace de solo fragmento llevaría a la portada.
   */
  protected saltarAlContenido(evento: Event): void {
    evento.preventDefault();
    this.contenido().nativeElement.focus();
  }

  /**
   * Desplaza la navegación hasta que la sección activa quede a la vista: en la
   * franja, centrada; en la barra lateral, sin salirse por arriba ni por abajo.
   * No usa `scrollIntoView`, que desplazaría también la ventana si la navegación
   * está fuera de la vista.
   */
  private revelarActiva(): void {
    const nav = this.navegacion().nativeElement;
    const activa = nav.querySelector<HTMLElement>('.panel-trabajador__enlace--activo');
    if (!activa) {
      return;
    }
    const marco = nav.getBoundingClientRect();
    const pastilla = activa.getBoundingClientRect();
    nav.scrollLeft += pastilla.left - marco.left - (nav.clientWidth - pastilla.width) / 2;
    const arriba = pastilla.top - marco.top;
    if (arriba < 0) {
      nav.scrollTop += arriba;
    } else if (arriba + pastilla.height > nav.clientHeight) {
      nav.scrollTop += arriba + pastilla.height - nav.clientHeight;
    }
  }

  /** Dice qué bordes de la navegación esconden secciones; también al desplazarla. */
  protected medirBordes(): void {
    const nav = this.navegacion().nativeElement;
    const oculto = nav.scrollWidth - nav.clientWidth;
    this.escondeAntes.set(nav.scrollLeft > 1);
    this.escondeDespues.set(oculto - nav.scrollLeft > 1);
  }
}
