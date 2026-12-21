import {
  DestroyRef,
  ElementRef,
  Injector,
  Renderer2,
  afterNextRender,
  inject,
} from '@angular/core';

import { FalloDeGuardado } from './descarte-protegido';

/** El contenedor del diálogo: el elemento que Material vuelve enfocable. */
const CONTENEDOR_DEL_DIALOGO = 'mat-dialog-container';

/** Los controles en los que el foco puede quedarse mientras el diálogo envía. */
const CAMPOS_DEL_FORMULARIO = 'input, mat-select';

/** El aviso del diálogo: la alerta del error del servidor, que lleva `tabindex="-1"`. */
const AVISO_DEL_DIALOGO = '[role="alert"][tabindex="-1"]';

/**
 * Lleva el foco de un diálogo con formulario desde que se pulsa «Guardar»:
 * mientras envía y cuando el servidor rechaza el guardado.
 *
 * Mientras envía, «Guardar» y «Cancelar» están deshabilitados y un control
 * deshabilitado suelta el foco al documento, fuera del modal. El foco espera en
 * el contenedor del diálogo, que no es parada de Tab y muestra el contorno
 * general del foco, y no se va de él. Cuando el servidor rechaza el guardado,
 * va al campo que señaló o, si no señaló ninguno que el diálogo pueda corregir,
 * al aviso del diálogo.
 */
export class FocoDelGuardado {
  private readonly anfitrion = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly renderer = inject(Renderer2);
  private enviando = false;
  private dejarDeRetener: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.enviando = false;
      this.dejarDeRetener?.();
    });
  }

  /**
   * Se llama antes de deshabilitar los botones al empezar a enviar. El foco se
   * queda en el campo desde el que se envió, con Enter; si está en cualquier
   * otro sitio —en «Guardar», en el aviso, que desaparece al reenviar, o fuera
   * del diálogo— pasa al contenedor.
   */
  alEmpezarAGuardar(): void {
    const contenedor = this.contenedor();
    if (!contenedor) {
      return;
    }
    this.enviando = true;
    // Un clic en un texto del diálogo dejaría el foco fuera mientras envía; en el fondo ya lo
    // devuelve Material a su primer control, porque el diálogo no puede cerrarse mientras guarda
    this.dejarDeRetener ??= this.renderer.listen(contenedor, 'focusout', (evento: FocusEvent) =>
      this.retener(evento),
    );
    const activo = contenedor.ownerDocument.activeElement;
    const enUnCampo = !!activo?.matches(CAMPOS_DEL_FORMULARIO) && contenedor.contains(activo);
    if (!enUnCampo) {
      contenedor.focus();
    }
  }

  /**
   * Se llama tras recibir el rechazo y poner su error en el formulario. Lleva el
   * foco, una vez renderizado el error —con `aria-invalid` y `aria-describedby`
   * ya aplicados al campo—, al campo que el servidor señaló; si el diálogo no
   * tiene ese campo o no puede recibir el foco, al aviso.
   */
  alSerRechazado(fallo: FalloDeGuardado): void {
    this.enviando = false;
    afterNextRender(
      () => {
        const contenedor = this.contenedor();
        // El diálogo ya se cerró
        if (!contenedor) {
          return;
        }
        const dialogo = this.anfitrion.nativeElement;
        const campo =
          fallo.campo === null
            ? null
            : dialogo.querySelector<HTMLElement>(`[formcontrolname="${fallo.campo}"]`);
        const aviso = dialogo.querySelector<HTMLElement>(AVISO_DEL_DIALOGO);
        // Si un destino no existe o no recibe el foco, prueba el siguiente: el foco no queda fuera
        for (const destino of [campo, aviso, contenedor]) {
          if (!destino || destino.matches(':disabled')) {
            continue;
          }
          destino.focus();
          if (contenedor.contains(destino.ownerDocument.activeElement)) {
            return;
          }
        }
      },
      { injector: this.injector },
    );
  }

  /** Mientras envía, un foco que va a quedar fuera del diálogo vuelve al contenedor. */
  private retener(evento: FocusEvent): void {
    const contenedor = this.contenedor();
    const destino = evento.relatedTarget;
    if (
      !this.enviando ||
      !contenedor ||
      (destino instanceof Node && contenedor.contains(destino))
    ) {
      return;
    }
    // El navegador termina de quitar el foco después de avisar: se devuelve en la tarea siguiente
    // Solo si sigue fuera: la captura de foco de Material ya puede haberlo devuelto a un control
    setTimeout(() => {
      if (this.enviando && !contenedor.contains(contenedor.ownerDocument.activeElement)) {
        contenedor.focus();
      }
    }, 0);
  }

  private contenedor(): HTMLElement | null {
    return this.anfitrion.nativeElement.closest<HTMLElement>(CONTENEDOR_DEL_DIALOGO);
  }
}
