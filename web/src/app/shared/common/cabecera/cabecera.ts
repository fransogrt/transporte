import { Component, computed, input, output } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatToolbar } from '@angular/material/toolbar';
import { RouterLink } from '@angular/router';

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
  /** Correo opcional que el desplegable de usuario muestra junto al nombre. */
  readonly correoUsuario = input('');
  /** Etiqueta accesible del icono que abre el desplegable de cuenta. */
  protected readonly etiquetaCuenta = computed(() =>
    this.nombreUsuario() ? `Cuenta de ${this.nombreUsuario()}` : 'Cuenta de usuario',
  );
  readonly noDisponible = output<string>();
}
