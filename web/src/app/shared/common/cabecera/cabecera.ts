import { Component, input, output } from '@angular/core';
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
  /** La página activa la variante de portal (barra oscura) de las áreas autenticadas, cliente o trabajador. */
  readonly portal = input(false);
  /** Nombre para la zona de usuario: la empresa del cliente o la persona trabajadora. */
  readonly nombreUsuario = input('');
  readonly noDisponible = output<string>();
}
