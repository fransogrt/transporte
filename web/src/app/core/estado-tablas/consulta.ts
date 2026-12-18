import { OrdenListado } from './estado-tablas';

/** Valor con el que se compara una fila en un campo: texto o número. */
export type AccesoFila<T> = (fila: T, campo: string) => string | number;

// Cotejamiento del español: «ñ» y tildes en su sitio, sin distinguir mayúsculas.
const cotejo = new Intl.Collator('es', { sensitivity: 'base' });

/** Pone el texto en minúsculas y sin tildes, para que la búsqueda tolere ambas formas. */
export function normalizar(texto: string): string {
  return texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '');
}

/**
 * Filas cuya búsqueda aparece en el texto dado, ignorando mayúsculas y tildes.
 * Una búsqueda vacía devuelve todas las filas.
 */
export function buscarFilas<T>(
  filas: readonly T[],
  busqueda: string,
  texto: (fila: T) => string,
): T[] {
  const consulta = normalizar(busqueda.trim());
  if (consulta === '') {
    return [...filas];
  }
  return filas.filter((fila) => normalizar(texto(fila)).includes(consulta));
}

/**
 * Copia ordenada de las filas por un campo: los números se comparan como
 * tales y el texto con el cotejamiento del español. El código desempata siempre
 * en sentido ascendente, igual que hace el servidor, de modo que el orden es
 * estable aunque el campo se repita.
 */
export function ordenarFilas<T>(
  filas: readonly T[],
  orden: OrdenListado,
  acceso: AccesoFila<T>,
): T[] {
  const sentido = orden.direccion === 'desc' ? -1 : 1;
  return [...filas].sort(
    (a, b) =>
      sentido * comparar(acceso(a, orden.orden), acceso(b, orden.orden)) ||
      comparar(acceso(a, 'code'), acceso(b, 'code')),
  );
}

function comparar(a: string | number, b: string | number): number {
  return typeof a === 'number' && typeof b === 'number'
    ? a - b
    : cotejo.compare(String(a), String(b));
}
