import { Component, computed, input, output } from '@angular/core';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatToolbar } from '@angular/material/toolbar';
import { RouterLink } from '@angular/router';

/** Área autenticada que aloja la variante de portal de la cabecera. */
export type AreaPortal = 'cliente' | 'trabajador';

/**
 * Sección de la navegación del portal. Con `ruta` navega a su pantalla; con
 * `calcular` conecta con el cotizador; sin ninguna de las dos, avisa de que
 * todavía no está disponible.
 */
interface SeccionPortal {
  readonly etiqueta: string;
  readonly ruta?: string;
  readonly calcular?: boolean;
}

const SECCIONES_CLIENTE: readonly SeccionPortal[] = [
  { etiqueta: 'Calcular', calcular: true },
  { etiqueta: 'Seguimiento', ruta: '/seguimiento' },
  { etiqueta: 'Pedidos' },
  { etiqueta: 'Expediciones' },
  { etiqueta: 'Carrito' },
];

const SECCIONES_TRABAJADOR: readonly SeccionPortal[] = [
  { etiqueta: 'Pedidos' },
  { etiqueta: 'Expediciones' },
  { etiqueta: 'Clientes' },
  { etiqueta: 'Geografía', ruta: '/geografia/municipios' },
  { etiqueta: 'Facturas' },
];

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
  /** Área del portal: portal del cliente o panel del trabajador; fija etiqueta, navegación y desplegable. */
  readonly area = input<AreaPortal>('cliente');
  /** Nombre para la zona de usuario: la empresa del cliente o la persona trabajadora. */
  readonly nombreUsuario = input('');
  /** Correo opcional que el desplegable de usuario muestra junto al nombre. */
  readonly correoUsuario = input('');
  /** Etiqueta accesible del icono que abre el desplegable de cuenta. */
  protected readonly etiquetaCuenta = computed(() =>
    this.nombreUsuario() ? `Cuenta de ${this.nombreUsuario()}` : 'Cuenta de usuario',
  );
  /** Etiqueta del área junto al isotipo, junto a la marca de la variante de portal. */
  protected readonly etiquetaArea = computed(() =>
    this.area() === 'trabajador' ? 'Panel del trabajador' : 'Portal del cliente',
  );
  /** Secciones de navegación según el área del portal. */
  protected readonly secciones = computed(() =>
    this.area() === 'trabajador' ? SECCIONES_TRABAJADOR : SECCIONES_CLIENTE,
  );
  /** El desplegable de cuenta solo enlaza al perfil en el área de cliente. */
  protected readonly esCliente = computed(() => this.area() === 'cliente');
  readonly noDisponible = output<string>();

  /** Abre las secciones que no navegan por router: el cotizador o el aviso de no disponible. */
  protected abrirSeccion(seccion: SeccionPortal): void {
    if (seccion.calcular) {
      this.calcular.emit();
      return;
    }
    if (!seccion.ruta) {
      this.noDisponible.emit(seccion.etiqueta);
    }
  }
}
