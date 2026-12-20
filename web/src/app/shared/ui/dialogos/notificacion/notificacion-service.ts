import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';

import { DatosNotificacion, Notificacion, TipoNotificacion } from './notificacion';

/** Milisegundos que permanece cada clase de aviso antes de cerrarse sola. */
const DURACION: Record<TipoNotificacion, number> = {
  exito: 4000,
  advertencia: 6000,
  // Un error se lee con más calma y conviene que siga visible mientras se corrige.
  error: 8000,
};

/**
 * Notificaciones del sistema: avisos temporales en la esquina inferior
 * derecha que informan del resultado de una operación o de un impedimento.
 */
@Injectable({ providedIn: 'root' })
export class NotificacionService {
  private readonly snackBar = inject(MatSnackBar);

  exito(mensaje: string): void {
    this.abrir('exito', mensaje);
  }

  error(mensaje: string): void {
    this.abrir('error', mensaje);
  }

  advertencia(mensaje: string): void {
    this.abrir('advertencia', mensaje);
  }

  private abrir(tipo: TipoNotificacion, mensaje: string): void {
    this.snackBar.openFromComponent(Notificacion, {
      data: { tipo, mensaje } satisfies DatosNotificacion,
      duration: DURACION[tipo],
      horizontalPosition: 'right',
      verticalPosition: 'bottom',
      // Un error se anuncia con urgencia (role alert); los demás, sin interrumpir
      politeness: tipo === 'error' ? 'assertive' : 'polite',
      panelClass: ['c-notificacion-panel', `c-notificacion-panel--${tipo}`],
    });
  }
}
