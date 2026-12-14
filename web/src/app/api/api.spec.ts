import { HttpErrorResponse } from '@angular/common/http';

import { URL_BASE_API, mensajeErrorApi, urlApi } from './api';

describe('Punto común de la API', () => {
  it('construye la URL de un recurso sobre la base de la API', () => {
    expect(urlApi('communities')).toBe(`${URL_BASE_API}/communities`);
  });

  it('construye la URL de un recurso anidado sin tocar los códigos', () => {
    expect(urlApi('provinces', '03', 'municipalities')).toBe('/api/provinces/03/municipalities');
  });

  it('extrae el detalle de una respuesta problem+json', () => {
    const error = new HttpErrorResponse({
      status: 404,
      error: { title: 'Not Found', detail: 'No existe la provincia.' },
    });

    expect(mensajeErrorApi(error)).toBe('No existe la provincia.');
  });

  it('usa el título del problema cuando no hay detalle', () => {
    const error = new HttpErrorResponse({ status: 400, error: { title: 'Bad Request' } });

    expect(mensajeErrorApi(error)).toBe('Bad Request');
  });

  it('devuelve un mensaje genérico cuando el fallo no trae texto', () => {
    const error = new HttpErrorResponse({ status: 0, statusText: 'Unknown Error' });

    expect(mensajeErrorApi(error)).toBe(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
  });
});
