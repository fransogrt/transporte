import { buscarFilas, normalizar, ordenarFilas } from './consulta';

interface Fila {
  code: string;
  name: string;
  total: number;
}

const acceso = (fila: Fila, campo: string): string | number => fila[campo as keyof Fila];

const FILAS: Fila[] = [
  { code: '01', name: 'Ñora', total: 3 },
  { code: '02', name: 'Ávila', total: 20 },
  { code: '03', name: 'avión', total: 100 },
  { code: '04', name: 'Zamora', total: 4 },
  { code: '05', name: 'nava', total: 4 },
];

describe('Consultas de los listados', () => {
  it('normaliza el texto sin mayúsculas ni tildes', () => {
    expect(normalizar('  Cádiz, Coruña y ÁVILA ')).toBe('  cadiz, coruna y avila ');
  });

  it('busca ignorando mayúsculas y tildes, y sin búsqueda devuelve todas las filas', () => {
    const texto = (fila: Fila): string => `${fila.name} ${fila.code}`;

    expect(buscarFilas(FILAS, 'ALCALA', texto)).toEqual([]);
    expect(buscarFilas(FILAS, 'avila', texto).map((fila) => fila.code)).toEqual(['02']);
    expect(buscarFilas(FILAS, '  ', texto)).toEqual(FILAS);
    expect(buscarFilas(FILAS, '', texto)).not.toBe(FILAS);
    expect(buscarFilas(FILAS, '05', texto).map((fila) => fila.name)).toEqual(['nava']);
  });

  it('ordena por texto con el cotejamiento del español, en ambos sentidos', () => {
    const ascendente = ordenarFilas(FILAS, { orden: 'name', direccion: 'asc' }, acceso).map(
      (f) => f.name,
    );

    // La eñe va tras la ene y las tildes no alteran el orden alfabético.
    expect(ascendente).toEqual(['Ávila', 'avión', 'nava', 'Ñora', 'Zamora']);
    expect(
      ordenarFilas(FILAS, { orden: 'name', direccion: 'desc' }, acceso).map((f) => f.name),
    ).toEqual(ascendente.slice().reverse());
    // La lista original no cambia.
    expect(FILAS[0]!.name).toBe('Ñora');
  });

  it('ordena los números como tales y por el código de forma ascendente', () => {
    expect(
      ordenarFilas(FILAS, { orden: 'total', direccion: 'desc' }, acceso).map((f) => f.total),
    ).toEqual([100, 20, 4, 4, 3]);
    expect(
      ordenarFilas(FILAS, { orden: 'total', direccion: 'asc' }, acceso).map((f) => f.code),
    ).toEqual(['01', '04', '05', '02', '03']);
    expect(
      ordenarFilas(FILAS, { orden: 'code', direccion: 'desc' }, acceso).map((f) => f.code),
    ).toEqual(['05', '04', '03', '02', '01']);
  });

  it('desempata siempre por el código ascendente, también al ordenar en sentido descendente', () => {
    const repetidos: Fila[] = [
      { code: '09', name: 'Igual', total: 1 },
      { code: '02', name: 'igual', total: 1 },
      { code: '11', name: 'IGUAL', total: 1 },
    ];

    expect(
      ordenarFilas(repetidos, { orden: 'name', direccion: 'desc' }, acceso).map((f) => f.code),
    ).toEqual(['02', '09', '11']);
  });
});
