import { HttpErrorResponse, provideHttpClient, withXsrfConfiguration } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { mensajeErrorApi, urlApi } from '../api';
import { CatalogApi } from './catalog-api';
import { Comunidad, Municipio, PaginaMunicipios, Provincia, ZonaLogistica } from './catalog.model';

const COMUNIDADES: Comunidad[] = [
  {
    code: '01',
    name: 'Andalucía',
    childCount: 8,
    canDelete: false,
    deleteBlockedReason: 'tiene 8 provincias',
  },
  { code: '97', name: 'Sin provincias', childCount: 0, canDelete: true, deleteBlockedReason: null },
];

const PROVINCIAS: Provincia[] = [
  {
    code: '11',
    name: 'Cádiz',
    communityCode: '01',
    zoneId: 1,
    capitalCode: '11012',
    capitalId: 12,
    zoneCenterId: 21,
    zoneCenterCode: '14021',
    capitalName: 'Cádiz',
    zoneName: 'Andalucía',
    childCount: 44,
    canDelete: false,
    deleteBlockedReason: 'tiene 44 municipios',
  },
];

const MUNICIPIOS: Municipio[] = [
  {
    id: 12,
    code: '11012',
    name: 'Cádiz',
    provinceCode: '11',
    canDelete: false,
    deleteBlockedReason: 'es la capital de su provincia',
    sameNameAndCode: false,
    lastCapital: false,
  },
  {
    id: 1,
    code: '11001',
    name: 'Alcalá de los Gazules',
    provinceCode: '11',
    canDelete: true,
    deleteBlockedReason: null,
    sameNameAndCode: false,
    lastCapital: false,
  },
];

const PAGINA: PaginaMunicipios = { items: MUNICIPIOS, page: 2, size: 10, totalElements: 44 };

const ZONAS: ZonaLogistica[] = [{ id: 1, name: 'Andalucía', centerId: 21, centerCode: '14021' }];

describe('CatalogApi', () => {
  let api: CatalogApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        // La misma configuración de la aplicación: el token CSRF viaja en la cabecera del contrato.
        provideHttpClient(withXsrfConfiguration({ headerName: 'X-CSRF-TOKEN' })),
        provideHttpClientTesting(),
      ],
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

  it('pide una comunidad por su código, conservando los ceros iniciales', async () => {
    const promesa = api.comunidad('01');

    http.expectOne(urlApi('communities', '01')).flush(COMUNIDADES[0]!);

    const comunidad = await promesa;
    expect(comunidad.code).toBe('01');
    expect(comunidad.canDelete).toBeFalsy();
    expect(comunidad.deleteBlockedReason).toBe('tiene 8 provincias');
  });

  it('pide las provincias filtrando por comunidad con el código como texto', async () => {
    const promesa = api.provincias('01');

    const peticion = http.expectOne(
      (req) => req.url === urlApi('provinces') && req.params.get('communityCode') === '01',
    );
    expect(peticion.request.method).toBe('GET');
    peticion.flush(PROVINCIAS);

    await expect(promesa).resolves.toEqual(PROVINCIAS);
  });

  it('pide los municipios de una sola provincia, sin paginación ni búsqueda', async () => {
    const promesa = api.municipios('11');

    const peticion = http.expectOne(urlApi('provinces', '11', 'municipalities'));
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.keys()).toEqual([]);
    peticion.flush(MUNICIPIOS);

    await expect(promesa).resolves.toEqual(MUNICIPIOS);
  });

  it('conserva los ceros iniciales de los códigos INE en las respuestas', async () => {
    const promesa = api.municipios('03');

    http.expectOne(urlApi('provinces', '03', 'municipalities')).flush([
      {
        id: 1,
        code: '03001',
        name: 'Alacant',
        provinceCode: '03',
        canDelete: true,
        deleteBlockedReason: null,
        sameNameAndCode: false,
        lastCapital: false,
      },
    ]);

    const municipios = await promesa;
    expect(municipios.map((municipio) => municipio.code)).toEqual(['03001']);
  });

  it('pide una página de municipios con búsqueda, página, tamaño y orden', async () => {
    const promesa = api.paginaMunicipios({
      provinceCode: '11',
      search: ' cadiz ',
      page: 2,
      size: 10,
      sort: 'name',
      order: 'desc',
    });

    const peticion = http.expectOne((req) => req.url === urlApi('municipalities'));
    expect(peticion.request.method).toBe('GET');
    expect(peticion.request.params.keys().sort()).toEqual([
      'order',
      'page',
      'provinceCode',
      'search',
      'size',
      'sort',
    ]);
    expect(peticion.request.params.get('provinceCode')).toBe('11');
    expect(peticion.request.params.get('search')).toBe('cadiz');
    expect(peticion.request.params.get('page')).toBe('2');
    expect(peticion.request.params.get('size')).toBe('10');
    expect(peticion.request.params.get('sort')).toBe('name');
    expect(peticion.request.params.get('order')).toBe('desc');
    peticion.flush(PAGINA);

    await expect(promesa).resolves.toEqual(PAGINA);
  });

  it('omite la búsqueda de la página de municipios cuando está vacía', async () => {
    const promesa = api.paginaMunicipios({
      provinceCode: '11',
      search: '   ',
      page: 0,
      size: 10,
      sort: 'code',
      order: 'asc',
    });

    const peticion = http.expectOne((req) => req.url === urlApi('municipalities'));
    expect(peticion.request.params.has('search')).toBeFalsy();
    expect(peticion.request.params.get('page')).toBe('0');
    expect(peticion.request.params.get('sort')).toBe('code');
    expect(peticion.request.params.get('order')).toBe('asc');
    peticion.flush({ ...PAGINA, page: 0 });

    await promesa;
  });

  it('crea, renombra y elimina una comunidad contra su recurso', async () => {
    const creada = api.crearComunidad({ code: '97', name: 'De prueba' });
    const alta = http.expectOne({ method: 'POST', url: urlApi('communities') });
    expect(alta.request.body).toEqual({ code: '97', name: 'De prueba' });
    alta.flush(COMUNIDADES[1]!);
    await creada;

    const renombrada = api.renombrarComunidad('97', 'Renombrada');
    http.expectOne({ method: 'PATCH', url: urlApi('communities', '97') }).flush({
      ...COMUNIDADES[1]!,
      name: 'Renombrada',
    });
    await renombrada;

    const eliminada = api.eliminarComunidad('97');
    http
      .expectOne({ method: 'DELETE', url: urlApi('communities', '97') })
      .flush(null, { status: 204, statusText: 'No Content' });
    await expect(eliminada).resolves.toBeUndefined();
  });

  it('pide una provincia y la edita solo con los campos indicados', async () => {
    const leida = api.provincia('11');
    http.expectOne(urlApi('provinces', '11')).flush(PROVINCIAS[0]!);
    await leida;

    const editada = api.actualizarProvincia('11', { name: 'Cádiz', capitalCode: '11001' });
    const peticion = http.expectOne({ method: 'PATCH', url: urlApi('provinces', '11') });
    expect(peticion.request.body).toEqual({ name: 'Cádiz', capitalCode: '11001' });
    peticion.flush(PROVINCIAS[0]!);
    await editada;

    const creada = api.crearProvincia({
      code: '98',
      name: 'Nueva',
      communityCode: '01',
      zoneId: 1,
    });
    const alta = http.expectOne({ method: 'POST', url: urlApi('provinces') });
    expect(alta.request.body).toEqual({
      code: '98',
      name: 'Nueva',
      communityCode: '01',
      zoneId: 1,
    });
    alta.flush(PROVINCIAS[0]!);
    await creada;

    const eliminada = api.eliminarProvincia('98');
    http
      .expectOne({ method: 'DELETE', url: urlApi('provinces', '98') })
      .flush(null, { status: 204, statusText: 'No Content' });
    await eliminada;
  });

  it('crea, renombra y elimina un municipio', async () => {
    const creado = api.crearMunicipio({ code: '11099', name: 'De prueba', provinceCode: '11' });
    const alta = http.expectOne({ method: 'POST', url: urlApi('municipalities') });
    expect(alta.request.body).toEqual({ code: '11099', name: 'De prueba', provinceCode: '11' });
    alta.flush(MUNICIPIOS[1]!);
    await creado;

    const renombrado = api.actualizarMunicipio('11099', 1, 'Renombrado');
    const edicion = http.expectOne({
      method: 'PATCH',
      url: urlApi('municipalities', '11099') + '?id=1',
    });
    expect(edicion.request.body).toEqual({ name: 'Renombrado' });
    edicion.flush(MUNICIPIOS[1]!);
    await renombrado;

    const eliminado = api.eliminarMunicipio('11099', 1);
    const baja = http.expectOne({
      method: 'DELETE',
      url: urlApi('municipalities', '11099') + '?id=1',
    });
    expect(baja.request.params.has('allowLastCapital')).toBeFalsy();
    baja.flush(null, { status: 204, statusText: 'No Content' });
    await eliminado;
  });

  it('expresa la confirmación de la última capital al eliminarla', async () => {
    const eliminado = api.eliminarMunicipio('11012', 12, true);

    const baja = http.expectOne(
      (req) => req.method === 'DELETE' && req.url === urlApi('municipalities', '11012'),
    );
    expect(baja.request.params.get('allowLastCapital')).toBe('true');
    baja.flush(null, { status: 204, statusText: 'No Content' });

    await eliminado;
  });

  it('pide las zonas logísticas', async () => {
    const promesa = api.zonas();

    http.expectOne({ method: 'GET', url: urlApi('logistic-zones') }).flush(ZONAS);

    await expect(promesa).resolves.toEqual(ZONAS);
  });

  it('devuelve el token CSRF de la cookie en la cabecera del contrato al escribir', async () => {
    document.cookie = 'XSRF-TOKEN=token-de-prueba; path=/';

    const promesa = api.crearComunidad({ code: '97', name: 'De prueba' });

    const alta = http.expectOne({ method: 'POST', url: urlApi('communities') });
    expect(alta.request.headers.get('X-CSRF-TOKEN')).toBe('token-de-prueba');
    alta.flush(COMUNIDADES[1]!);
    await promesa;

    // Las lecturas no lo llevan.
    const lectura = api.comunidades();
    const peticion = http.expectOne({ method: 'GET', url: urlApi('communities') });
    expect(peticion.request.headers.has('X-CSRF-TOKEN')).toBeFalsy();
    peticion.flush(COMUNIDADES);
    await lectura;

    document.cookie = 'XSRF-TOKEN=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT';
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
