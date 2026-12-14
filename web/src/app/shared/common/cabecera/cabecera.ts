import { Component, computed, input, output } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatToolbar } from '@angular/material/toolbar';
import { RouterLink, RouterLinkActive } from '@angular/router';

@Component({
  selector: 'mlt-cabecera',
  imports: [
    MatButton,
    MatIconButton,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatToolbar,
    RouterLink,
    RouterLinkActive,
  ],
  templateUrl: './cabecera.html',
  styleUrl: './cabecera.scss',
})
export class Cabecera {
  /** La página conecta «Calcular» con el cotizador; la cabecera no depende de las funcionalidades. */
  readonly calcular = output<void>();
  readonly cliente = input(false);
  readonly nombreCliente = input('');
  readonly noDisponible = output<string>();

  /** Iniciales de la empresa para el avatar del portal de cliente. */
  readonly inicialesCliente = computed(() =>
    this.nombreCliente()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((palabra) => palabra.charAt(0).toUpperCase())
      .join(''),
  );
}
