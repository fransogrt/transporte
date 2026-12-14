import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { mensajeErrorApi, urlApi } from '../api';
import { CatalogApi } from './catalog-api';
import { Comunidad, Municipio, Provincia } from './catalog.model';

describe('CatalogApi', () => {
  let api: CatalogApi;
  let http: HttpTestingController;

  const COMUNIDADES: Comunidad[] = [
    { code: '08', name: 'Castilla y León' },
    { code: '10', name: 'Comunitat Valenciana' },
  ];

  const PROVINCIAS: Provincia[] = [
    {
      code: '09',
      name: 'Burgos',
      communityCode: '08',
      zoneId: 3,
      capitalCode: '09003',
      zoneCenterCode: '09003',
    },
  ];

  const MUNICIPIOS: Municipio[] = [
    { code: '09003', name: 'Burgos', provinceCode: '09' },
    { code: '09009', name: 'Briviesca', provinceCode: '09' },
  ];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(CatalogApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
  });

  it('pide la lista completa de comunidades', async () => {
    const promesa = api.comunidades();

    const peticion = http.expectOne(urlApi('communities'));
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.keys()).toEqual([]);
    peticion.flush(COMUNIDADES);

    await expect(promesa).resolves.toEqual(COMUNIDADES);
  });

  it('pide las provincias filtrando por comunidad con el código como texto', async () => {
    const promesa = api.provincias('08');

    const peticion = http.expectOne(
      (req) => req.url === urlApi('provinces') && req.params.get('communityCode') === '08',
    );
    expect(peticion.request.method).toBe('GET');
    peticion.flush(PROVINCIAS);

    await expect(promesa).resolves.toEqual(PROVINCIAS);
  });

  it('pide los municipios de una sola provincia, sin paginación ni búsqueda', async () => {
    const promesa = api.municipios('09');

    const peticion = http.expectOne(urlApi('provinces', '09', 'municipalities'));
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.keys()).toEqual([]);
    peticion.flush(MUNICIPIOS);

    await expect(promesa).resolves.toEqual(MUNICIPIOS);
  });

  it('conserva los ceros iniciales de los códigos INE en las respuestas', async () => {
    const promesa = api.municipios('03');

    http
      .expectOne(urlApi('provinces', '03', 'municipalities'))
      .flush([{ code: '03001', name: 'Alacant', provinceCode: '03' }]);

    const municipios = await promesa;
    expect(municipios.map((municipio) => municipio.code)).toEqual(['03001']);
  });

  it('propaga el fallo HTTP con su mensaje problem+json', async () => {
    const promesa = api.provincias('99');

    http
      .expectOne((req) => req.url === urlApi('provinces'))
      .flush(
        { title: 'Not Found', detail: 'No existe la comunidad.' },
        { status: 404, statusText: 'Not Found' },
      );

    const error = await promesa.then(
      () => {
        throw new Error('debía rechazar');
      },
      (fallo) => fallo,
    );
    expect(error).toBeInstanceOf(HttpErrorResponse);
    expect(mensajeErrorApi(error)).toBe('No existe la comunidad.');
  });
});
