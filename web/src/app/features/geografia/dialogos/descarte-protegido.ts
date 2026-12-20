import { HttpErrorResponse } from '@angular/common/http';
import { inject } from '@angular/core';
import { FormGroup } from '@angular/forms';

import { mensajeErrorApi } from '../../../api/api';
import { ConfirmacionService } from '../../../shared/ui/dialogos/confirmacion/confirmacion-service';

/** Campo de un formulario de territorio al que puede referirse un rechazo del servidor. */
export type CampoDeTerritorio = 'codigo' | 'nombre' | 'comunidad' | 'zona' | 'capital';

/** Cómo presentar en el formulario un guardado que el servidor rechazó. */
export interface FalloDeGuardado {
  mensaje: string;
  /** El código INE ya existe: solo puede ocurrir en el alta; el error va junto al código. */
  codigoDuplicado: boolean;
  /** Campo que el servidor rechazó, deducido de su respuesta; `null` si no lo identifica. */
  campo: CampoDeTerritorio | null;
}

/** El código ya existe: el único rechazo por conflicto que señala un campo. */
const CODIGO_DUPLICADO = 'El código indicado ya existe.';

/**
 * El servidor no señala el campo en su `problem+json`: responde con el estado y
 * con un `detail`. El campo se deduce de ambos a partir de los mensajes con los
 * que el backend rechaza cada uno (`CatalogErrorHandler`, `IneCode`,
 * `TerritorialName` y `CatalogServiceImpl`). Si el backend cambia uno, hay que
 * cambiarlo aquí.
 */
const CAMPO_POR_MENSAJE: readonly (readonly [campo: CampoDeTerritorio, mensaje: RegExp])[] = [
  ['codigo', /^El código debe ser un texto de \d+ dígitos\.$/],
  ['codigo', /^El territorio queda fuera de la cobertura peninsular\.$/],
  ['codigo', /^El código del municipio debe empezar por el de su provincia existente\.$/],
  ['nombre', /^El nombre es obligatorio y admite como máximo 200 caracteres\.$/],
  ['comunidad', /^La comunidad indicada no existe\.$/],
  ['zona', /^(La zona indicada no existe|El identificador de zona debe ser un entero positivo)\.$/],
  [
    'capital',
    /^(La capital debe ser un municipio de la propia provincia|Una capital asignada no se retira: sustitúyela por otro municipio de la provincia)\.$/,
  ],
];

/** El `detail` de una respuesta fallida de la API, sin espacios de sobra. */
function detalleDe(error: unknown): string {
  const cuerpo = error instanceof HttpErrorResponse ? error.error : null;
  const detail =
    cuerpo !== null && typeof cuerpo === 'object'
      ? (cuerpo as { detail?: unknown }).detail
      : undefined;
  return typeof detail === 'string' ? detail.trim() : '';
}

/** Traduce el fallo de un guardado en un mensaje mostrable y en el campo que lo motivó. */
export function falloDeGuardado(error: unknown): FalloDeGuardado {
  const estado = error instanceof HttpErrorResponse ? error.status : 0;
  const detail = detalleDe(error);
  const codigoDuplicado = estado === 409 && detail === CODIGO_DUPLICADO;
  return {
    mensaje: mensajeErrorApi(error),
    codigoDuplicado,
    campo: codigoDuplicado ? 'codigo' : campoRechazado(estado, detail),
  };
}

/** El campo que el servidor rechazó, deducido de su mensaje; `null` si no lo identifica. */
function campoRechazado(estado: number, detail: string): CampoDeTerritorio | null {
  // Solo una validación rechazada (400) habla de un campo; los demás errores son del servidor
  if (estado !== 400) {
    return null;
  }
  return CAMPO_POR_MENSAJE.find(([, mensaje]) => mensaje.test(detail))?.[0] ?? null;
}

/**
 * Lleva el rechazo del servidor al campo que lo motivó: su control toma el error
 * y lo muestra debajo, con lo escrito intacto. Devuelve `false` si el formulario
 * no tiene ese campo o no se puede corregir porque está deshabilitado, como el
 * código INE al editar: entonces el rechazo se explica en el aviso del diálogo.
 */
export function rechazarEnElCampo(formulario: FormGroup, fallo: FalloDeGuardado): boolean {
  const control = fallo.campo === null ? null : formulario.get(fallo.campo);
  if (!control || control.disabled) {
    return false;
  }
  control.setErrors(fallo.codigoDuplicado ? { duplicado: true } : { servidor: fallo.mensaje });
  control.markAsTouched();
  return true;
}

/**
 * Protección frente a cambios sin guardar en un formulario de diálogo. El
 * diálogo pregunta antes de cerrarse; si hay cambios, pide confirmación y no se
 * cierra hasta aceptar. Como la decisión del cierre es síncrona, la respuesta
 * llega después: solo al aceptar se cierra el diálogo.
 */
export class DescarteProtegido {
  private readonly confirmacion = inject(ConfirmacionService);
  private confirmando = false;
  private descartado = false;

  /**
   * Decide si el diálogo puede cerrarse ahora. No puede mientras guarda; sin
   * cambios, sí; con cambios, espera la confirmación de descartarlos y, una vez
   * concedida, deja cerrar.
   */
  permitirCierre(hayCambios: () => boolean, guardando: () => boolean, cerrar: () => void): boolean {
    if (this.descartado) {
      return true;
    }
    if (guardando()) {
      return false;
    }
    if (!hayCambios()) {
      return true;
    }
    if (!this.confirmando) {
      this.confirmando = true;
      void this.confirmacion
        .open(
          { titulo: 'Descartar cambios' },
          {
            mensaje: 'Tienes cambios sin guardar. Si sales, se perderán.',
            textoAceptar: 'Descartar',
            // Lo escrito se pierde sin recuperación: la confirmación es destructiva
            peligrosa: true,
          },
        )
        .then((descartar) => {
          this.confirmando = false;
          if (descartar) {
            // Volver a pedir el cierre ya no encuentra cambios que proteger
            this.descartado = true;
            cerrar();
          }
        });
    }
    return false;
  }
}
