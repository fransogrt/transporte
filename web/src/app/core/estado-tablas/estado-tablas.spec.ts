import { EstadoListado, EstadoTabla, EstadoTablaService } from './estado-tablas';

const POR_DEFECTO: EstadoListado = {
  busqueda: '',
  pagina: 1,
  tamanoPagina: 10,
  orden: 'code',
  direccion: 'asc',
};

const TAMANOS = [5, 10, 25, 50, 100];

function sanear(valor: EstadoListado): EstadoListado {
  return {
    ...valor,
    pagina: Math.max(1, Math.floor(valor.pagina)),
    tamanoPagina: TAMANOS.includes(valor.tamanoPagina) ? valor.tamanoPagina : 10,
  };
}

describe('EstadoTabla', () => {
  beforeEach(() => sessionStorage.clear());

  it('arranca con los valores por defecto y conserva cada cambio en sessionStorage', () => {
    const estado = new EstadoTabla('prueba:comunidades', sessionStorage, POR_DEFECTO);
    expect(estado.valor()).toEqual(POR_DEFECTO);

    estado.actualizar({ busqueda: 'cad' });
    estado.actualizar({ orden: 'name', direccion: 'desc' });

    expect(estado.valor()).toEqual({
      ...POR_DEFECTO,
      busqueda: 'cad',
      orden: 'name',
      direccion: 'desc',
    });
    expect(JSON.parse(sessionStorage.getItem('prueba:comunidades')!)).toEqual(estado.valor());
  });

  it('restaura lo conservado y completa lo que falta, no sirve o sobra', () => {
    sessionStorage.setItem(
      'prueba:provincias:01',
      JSON.stringify({
        busqueda: 'al',
        orden: 'name',
        pagina: 'tres',
        direccion: 'asc',
        ajeno: true,
      }),
    );

    const estado = new EstadoTabla('prueba:provincias:01', sessionStorage, POR_DEFECTO);

    expect(estado.valor()).toEqual({
      busqueda: 'al',
      pagina: 1,
      tamanoPagina: 10,
      orden: 'name',
      direccion: 'asc',
    });
    expect('ajeno' in estado.valor()).toBeFalsy();
  });

  it('supera un almacenamiento bloqueado, ilegible o ausente', () => {
    sessionStorage.setItem('prueba:roto', '{no es json');
    expect(new EstadoTabla('prueba:roto', sessionStorage, POR_DEFECTO).valor()).toEqual(
      POR_DEFECTO,
    );

    const bloqueado: Storage = {
      get length() {
        return 0;
      },
      clear: () => {},
      getItem: () => null,
      key: () => null,
      removeItem: () => {},
      setItem: () => {
        throw new DOMException('Sin espacio', 'QuotaExceededError');
      },
    };
    const conBloqueo = new EstadoTabla('prueba:bloqueado', bloqueado, POR_DEFECTO);
    conBloqueo.actualizar({ busqueda: 'cad' });
    expect(conBloqueo.valor().busqueda).toBe('cad');

    const sinAlmacen = new EstadoTabla('prueba:sin', null, POR_DEFECTO);
    sinAlmacen.actualizar({ pagina: 3 });
    expect(sinAlmacen.valor().pagina).toBe(3);
  });

  it('corrige con sanear tanto lo leído como lo cambiado', () => {
    sessionStorage.setItem('prueba:corregido', JSON.stringify({ pagina: 0, tamanoPagina: 7 }));

    const estado = new EstadoTabla('prueba:corregido', sessionStorage, POR_DEFECTO, sanear);

    expect(estado.valor().pagina).toBe(1);
    expect(estado.valor().tamanoPagina).toBe(10);

    estado.actualizar({ pagina: -2, tamanoPagina: 25 });
    expect(estado.valor()).toEqual({ ...POR_DEFECTO, pagina: 1, tamanoPagina: 25 });
  });

  it('vuelve al estado inicial y lo conserva', () => {
    const estado = new EstadoTabla('prueba:restablecer', sessionStorage, POR_DEFECTO);
    estado.actualizar({ busqueda: 'cad', pagina: 2 });

    estado.restablecer();

    expect(estado.valor()).toEqual(POR_DEFECTO);
    expect(JSON.parse(sessionStorage.getItem('prueba:restablecer')!)).toEqual(POR_DEFECTO);
  });
});

describe('EstadoTablaService', () => {
  beforeEach(() => sessionStorage.clear());

  it('devuelve la misma instancia para una misma clave y conserva cada una por separado', () => {
    const servicio = new EstadoTablaService();
    const andalucia = servicio.obtener('prueba:provincias:01', POR_DEFECTO);
    const cataluna = servicio.obtener('prueba:provincias:09', POR_DEFECTO);

    andalucia.actualizar({ busqueda: 'cad', pagina: 2 });
    cataluna.actualizar({ busqueda: 'bar' });

    expect(servicio.obtener('prueba:provincias:01', POR_DEFECTO)).toBe(andalucia);
    expect(andalucia.valor().busqueda).toBe('cad');
    expect(cataluna.valor()).toEqual({ ...POR_DEFECTO, busqueda: 'bar' });
  });

  it('supera una recarga: un servicio nuevo lee lo que dejó el anterior', () => {
    new EstadoTablaService().obtener('prueba:municipios:11', POR_DEFECTO).actualizar({
      busqueda: 'alcala',
      pagina: 3,
      orden: 'name',
    });

    expect(new EstadoTablaService().obtener('prueba:municipios:11', POR_DEFECTO).valor()).toEqual({
      ...POR_DEFECTO,
      busqueda: 'alcala',
      pagina: 3,
      orden: 'name',
    });
  });
});
