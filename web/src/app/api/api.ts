import { HttpErrorResponse } from '@angular/common/http';

/** URL base de la API REST de Transporte. */
export const URL_BASE_API = '/api';

/** Construye la URL de un recurso de la API a partir de sus segmentos. */
export function urlApi(...segmentos: string[]): string {
  return [URL_BASE_API, ...segmentos].join('/');
}

/**
 * Extrae el mensaje de una respuesta fallida de la API. El backend responde
 * `application/problem+json`, cuyo campo `detail` trae el motivo del rechazo;
 * si no llega, se usa un mensaje genérico con el que se puede reintentar.
 */
export function mensajeErrorApi(error: unknown): string {
  if (error instanceof HttpErrorResponse) {
    const cuerpo = error.error;
    if (cuerpo !== null && typeof cuerpo === 'object') {
      const { detail, title } = cuerpo as { detail?: unknown; title?: unknown };
      if (typeof detail === 'string' && detail.trim() !== '') {
        return detail;
      }
      if (typeof title === 'string' && title.trim() !== '') {
        return title;
      }
    }
  }
  return 'No se ha podido completar la consulta. Inténtalo de nuevo.';
}
