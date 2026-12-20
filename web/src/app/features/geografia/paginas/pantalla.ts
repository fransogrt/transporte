import { ElementRef, Injector, afterNextRender, inject } from '@angular/core';

import { DialogoNoDisponibleService } from '../../../shared/ui/dialogos/dialogo-no-disponible/dialogo-no-disponible-service';

/** Raíz de las pantallas de gestión territorial. */
export const RUTA_GESTION = '/gestion-territorial';

/** Nombre accesible de las migas de pan de las pantallas de gestión. */
export const ETIQUETA_MIGAS = 'Gestión territorial';

/** La persona trabajadora del ejemplo, hasta que exista sesión. */
export const NOMBRE_TRABAJADOR_EJEMPLO = 'Carmen Sanchis Ferrer';

/** Ayuda del icono de cada encabezado de código INE. */
export const AYUDA_INE = {
  comunidad: 'Código oficial de dos dígitos que identifica la comunidad autónoma.',
  provincia: 'Código oficial de dos dígitos que forma el prefijo de sus municipios.',
  municipio:
    'Código de cinco dígitos formado por los dos de la provincia y tres propios del municipio.',
} as const;

/**
 * Las secciones del panel sin pantalla están en construcción y «Salir» no tiene
 * sesión que cerrar: cada una se explica en el diálogo de no disponible.
 */
export function explicarNoDisponible(dialogo: DialogoNoDisponibleService, accion: string): void {
  const sinSesion = accion === 'Salir';
  dialogo.open(
    { titulo: sinSesion ? 'Salir no está disponible' : `«${accion}» está en construcción` },
    {
      mensaje: sinSesion
        ? 'No hay ninguna sesión iniciada; todavía no es posible cerrar sesión.'
        : 'Esta sección todavía no está disponible en el panel del trabajador.',
    },
  );
}

/**
 * Posición de la fila que recoge el foco cuando desaparece la que lo tenía: la
 * que pasa a ocupar su lugar o, si era la última, la anterior. Devuelve `-1`
 * cuando no queda ninguna.
 */
export function filaQueRecogeElFoco(posicionEliminada: number, filasRestantes: number): number {
  if (filasRestantes <= 0) {
    return -1;
  }
  return Math.min(posicionEliminada, filasRestantes - 1);
}

// Los focos del listado se buscan en el elemento de la pantalla porque las
// acciones de fila las dibuja `tl-tabla` a partir de la plantilla de cada
// página, y no son consultables desde ella.

/** Lleva el foco a la primera acción de una fila, que en los tres listados es «Editar». */
function enfocarAccionesDeFila(pantalla: Element, posicion: number): boolean {
  const accion = pantalla
    .querySelectorAll('tbody tr')
    [posicion]?.querySelector<HTMLButtonElement>('.l-gestion__acciones button');
  accion?.focus();
  return accion !== undefined && accion !== null;
}

/** Lleva el foco al botón de alta, que encabeza el listado; deshabilitado, no lo recibe. */
function enfocarAlta(pantalla: Element): boolean {
  const alta = pantalla.querySelector<HTMLButtonElement>('.l-gestion__cabecera button');
  if (!alta || alta.disabled) {
    return false;
  }
  alta.focus();
  return true;
}

/** Lleva el foco a la región del listado. */
function enfocarListado(pantalla: Element): void {
  pantalla.querySelector<HTMLElement>('tl-tabla [role="region"]')?.focus();
}

/**
 * Devuelve el foco al listado cuando desaparece el elemento que lo tenía: la
 * fila que se elimina o el aviso de error que se cierra al reintentar. Sin
 * él, el foco caería al documento y el recorrido con Tab volvería a empezar
 * por la barra lateral. El foco se mueve una vez renderizada la pantalla.
 */
export class FocoDelListado {
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /**
   * La fila eliminada deja el foco en la acción de la que ocupa su lugar, en
   * el botón de alta si no queda ninguna y, con el alta deshabilitado, en la
   * región del listado.
   */
  trasEliminar(posicionEliminada: number, filasRestantes: number): void {
    const posicion = filaQueRecogeElFoco(posicionEliminada, filasRestantes);
    this.trasRenderizar((pantalla) => {
      if (posicion < 0 || !enfocarAccionesDeFila(pantalla, posicion)) {
        if (!enfocarAlta(pantalla)) {
          enfocarListado(pantalla);
        }
      }
    });
  }

  /** Lleva el foco a la región del listado. */
  alListado(): void {
    this.trasRenderizar(enfocarListado);
  }

  private trasRenderizar(enfocar: (pantalla: Element) => void): void {
    afterNextRender(() => enfocar(this.anfitrion.nativeElement), { injector: this.injector });
  }
}
