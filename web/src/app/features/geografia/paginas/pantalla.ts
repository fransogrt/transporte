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
