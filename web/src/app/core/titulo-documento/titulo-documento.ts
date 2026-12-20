import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

/** Nombre de la aplicación en la pestaña; es el `<title>` con el que arranca `index.html`. */
export const NOMBRE_APLICACION = 'Transportes Levante';

/** Título de la pestaña de una pantalla: su nombre y el de la aplicación. */
export function tituloDeLaPestana(pantalla: string): string {
  return `${pantalla} · ${NOMBRE_APLICACION}`;
}

/**
 * Título de la pestaña a partir del de la ruta. Las rutas sin título dejan
 * solo el nombre de la aplicación, para que la pestaña no arrastre el de la
 * pantalla anterior al volver con el navegador.
 */
@Injectable({ providedIn: 'root' })
export class TituloDocumento extends TitleStrategy {
  private readonly documento = inject(Title);

  override updateTitle(estado: RouterStateSnapshot): void {
    const titulo = this.buildTitle(estado);
    this.documento.setTitle(titulo ? tituloDeLaPestana(titulo) : NOMBRE_APLICACION);
  }
}
