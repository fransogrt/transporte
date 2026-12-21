import { TestBed } from '@angular/core/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  RequestMatch,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { Component } from '@angular/core';
import { provideRouter, Router, Routes, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import {
  Comunidad,
  Municipio,
  PaginaMunicipios,
  Provincia,
} from '../../../../api/catalog/catalog.model';
import { TituloDocumento } from '../../../../core/titulo-documento/titulo-documento';

@Component({ template: '<p>inicio</p>' })
class InicioFalsa {}

const TOTAL = 45;

const ANDALUCIA: Comunidad = {
  code: '01',
  name: 'Andalucía',
  childCount: 8,
  canDelete: false,
  deleteBlockedReason: 'tiene 8 provincias',
};

const CADIZ: Provincia = {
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
  childCount: TOTAL,
  canDelete: false,
  deleteBlockedReason: `tiene ${TOTAL} municipios`,
};

const PRUEBA: Comunidad = {
  code: '97',
  name: 'Comunidad de prueba',
  childCount: 1,
  canDelete: false,
  deleteBlockedReason: 'tiene 1 provincia',
};

const PROVINCIA_DE_PRUEBA: Provincia = {
  code: '98',
  name: 'Provincia de prueba',
  communityCode: '97',
  zoneId: 1,
  capitalCode: '98001',
  capitalId: 1,
  zoneCenterId: 21,
  zoneCenterCode: '14021',
  capitalName: 'Última capital',
  zoneName: 'Andalucía',
  childCount: 1,
  canDelete: false,
  deleteBlockedReason: 'tiene 1 municipio',
};

/** Una provincia sin municipios: su primera página se lee vacía. */
const PROVINCIA_VACIA: Provincia = {
  code: '99',
  name: 'Provincia vacía',
  communityCode: '97',
  zoneId: 1,
  capitalCode: null,
  capitalId: null,
  zoneCenterId: 21,
  zoneCenterCode: '14021',
  capitalName: null,
  zoneName: 'Andalucía',
  childCount: 0,
  canDelete: true,
  deleteBlockedReason: null,
};

function municipio(n: number, cambios: Partial<Municipio> = {}): Municipio {
  return {
    id: n,
    code: `11${String(n).padStart(3, '0')}`,
    name: `Municipio ${n}`,
    provinceCode: '11',
    canDelete: true,
    deleteBlockedReason: null,
    sameNameAndCode: false,
    lastCapital: false,
    ...cambios,
  };
}

const CADIZ_CAPITAL = municipio(12, {
  name: 'Cádiz',
  canDelete: false,
  deleteBlockedReason: 'es la capital de su provincia',
});

/** Los municipios n..m de la provincia, con su capital en su sitio. */
function municipios(desde: number, hasta: number): Municipio[] {
  const lista: Municipio[] = [];
  for (let n = desde; n <= hasta; n++) {
    lista.push(n === 12 ? CADIZ_CAPITAL : municipio(n));
  }
  return lista;
}

function pagina(items: Municipio[], page: number, size: number, total = TOTAL): PaginaMunicipios {
  return { items, page, size, totalElements: total };
}

type Filtro = Record<string, string | null>;

/** Peticiones de página de municipios cuyos parámetros son exactamente los dados. */
function paginaPedida(filtro: Filtro): (req: HttpRequest<unknown>) => boolean {
  return (req) =>
    req.method === 'GET' &&
    req.url === '/api/municipalities' &&
    Object.entries(filtro).every(([nombre, valor]) =>
      valor === null ? !req.params.has(nombre) : req.params.get(nombre) === valor,
    );
}

/** La baja ordinaria: un DELETE sin la confirmación expresa de la última capital. */
const bajaOrdinaria =
  (codigo: string) =>
  (req: HttpRequest<unknown>): boolean =>
    req.method === 'DELETE' &&
    req.url === `/api/municipalities/${codigo}` &&
    !req.params.has('allowLastCapital');

/** La baja excepcional: un DELETE con la confirmación expresa de la última capital. */
const bajaExcepcional =
  (codigo: string) =>
  (req: HttpRequest<unknown>): boolean =>
    req.method === 'DELETE' &&
    req.url === `/api/municipalities/${codigo}` &&
    req.params.get('allowLastCapital') === 'true';

const PRIMERA_PAGINA: Filtro = {
  provinceCode: '11',
  page: '0',
  size: '10',
  sort: 'code',
  order: 'asc',
  search: null,
};

/** Deja pasar microtareas y macrotareas pendientes sin avanzar el reloj. */
async function ciclos(veces = 2): Promise<void> {
  for (let i = 0; i < veces; i++) {
    await new Promise((resolver) => setTimeout(resolver, 0));
  }
}

function botonDe(elemento: Element, texto: string): HTMLButtonElement {
  return [...elemento.querySelectorAll('button')].find(
    (boton) => boton.textContent?.trim() === texto,
  )!;
}

function filaPorCodigo(pagina: Element, codigo: string): HTMLTableRowElement {
  return [...pagina.querySelectorAll<HTMLTableRowElement>('tbody tr')].find(
    (fila) => fila.querySelector('.c-tabla__codigo')?.textContent?.trim() === codigo,
  )!;
}

/** El texto del estado vacío del listado, con los espacios normalizados. */
function textoDelVacio(pagina: Element): string | undefined {
  return pagina.querySelector('.c-tabla__vacio')?.textContent?.replace(/\s+/g, ' ').trim();
}

function codigos(pagina: Element): (string | undefined)[] {
  return [...pagina.querySelectorAll('tbody tr .c-tabla__codigo')].map((celda) =>
    celda.textContent?.trim(),
  );
}

function escribirEnDialogo(campo: string, valor: string): void {
  const entrada = document.querySelector<HTMLInputElement>(
    `mat-dialog-container input[formControlName="${campo}"]`,
  )!;
  entrada.value = valor;
  entrada.dispatchEvent(new Event('input'));
}

// Las pantallas reales, sin la guarda de rutas: esta se prueba aparte y
// bloquearía la navegación hasta responder a su consulta.
const RUTAS: Routes = [
  { path: '', component: InicioFalsa },
  {
    path: 'gestion-territorial',
    title: 'Comunidades autónomas',
    loadComponent: () => import('../comunidades/comunidades').then((modulo) => modulo.Comunidades),
  },
  {
    path: 'gestion-territorial/:codigoComunidad',
    title: 'Provincias',
    loadComponent: () => import('../provincias/provincias').then((modulo) => modulo.Provincias),
  },
  {
    path: 'gestion-territorial/:codigoComunidad/:codigoProvincia',
    title: 'Municipios',
    loadComponent: () => import('./municipios').then((modulo) => modulo.Municipios),
  },
];

/** Foco de la región del listado: el que recoge el aviso de error al desaparecer. */
function focoDelListado(pagina: Element): Element | null {
  return pagina.querySelector('tl-tabla [role="region"]');
}

/**
 * Este DOM de pruebas no da geometría a los controles y, sin ella, CDK los
 * considera invisibles y no los enfoca al abrir un diálogo.
 */
function darGeometria() {
  return vi
    .spyOn(Element.prototype, 'getClientRects')
    .mockReturnValue([{ width: 10, height: 10 } as DOMRect] as unknown as DOMRectList);
}

describe('Municipios de una provincia', () => {
  let harness: RouterTestingHarness;
  let pagina_: Element;
  let documentos: HarnessLoader;
  let http: HttpTestingController;

  /** Responde a una petición ya pedida y deja que la pantalla se estabilice. */
  async function responder(
    match: string | RequestMatch | ((req: HttpRequest<unknown>) => boolean),
    cuerpo: NonNullable<Parameters<TestRequest['flush']>[0]> | null,
    estado = 200,
  ): Promise<void> {
    // Una petición tarda en pedirse mientras cierra un diálogo o se estabiliza la
    // pantalla. expectOne ya la reclama: se responde esa misma.
    let peticion: TestRequest | undefined;
    await expect
      .poll(() => {
        try {
          peticion = http.expectOne(match as RequestMatch);
          return true;
        } catch {
          return false;
        }
      })
      .toBe(true);
    peticion!.flush(cuerpo, { status: estado, statusText: '' });
    await harness.fixture.whenStable();
    await ciclos();
  }

  function responderPagina(filtro: Filtro, cuerpo: PaginaMunicipios): Promise<void> {
    return responder(paginaPedida(filtro), cuerpo);
  }

  /** Responde a lo que pide la pantalla al abrirse: la provincia, su comunidad y la consulta vigente. */
  async function servirPantalla(
    comunidad: Comunidad,
    provincia: Provincia,
    filtro: Filtro,
    primera: PaginaMunicipios,
  ): Promise<void> {
    // La pantalla lee primero la provincia y, con ella, su comunidad
    await responder({ method: 'GET', url: `/api/provinces/${provincia.code}` }, provincia);
    await responder({ method: 'GET', url: `/api/communities/${comunidad.code}` }, comunidad);
    await responderPagina({ ...filtro, provinceCode: provincia.code }, primera);
  }

  async function abrir(
    url = '/gestion-territorial/01/11',
    comunidad: Comunidad = ANDALUCIA,
    provincia: Provincia = CADIZ,
    primera: PaginaMunicipios = pagina(municipios(1, 10), 0, 10),
  ): Promise<void> {
    harness = await RouterTestingHarness.create(url);
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    await servirPantalla(comunidad, provincia, PRIMERA_PAGINA, primera);
    pagina_ = harness.routeNativeElement!;
  }

  async function textoDelUltimoAviso(): Promise<string> {
    const avisos = await documentos.getAllHarnesses(MatSnackBarHarness);
    return (await avisos[avisos.length - 1]!.host()).text();
  }

  function buscar(valor: string): void {
    const entrada = pagina_.querySelector<HTMLInputElement>('input[type="search"]')!;
    entrada.value = valor;
    entrada.dispatchEvent(new Event('input', { bubbles: true }));
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(RUTAS),
        { provide: TitleStrategy, useExisting: TituloDocumento },
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
    http.verify();
  });

  it('pide al servidor la primera página de 10 ordenada por código y la presenta', async () => {
    await abrir();

    // La pantalla tiene un único título principal; la pestaña nombra su provincia
    expect(pagina_.querySelectorAll('h1').length).toBe(1);
    expect(pagina_.querySelector('h1')?.textContent?.trim()).toBe('Municipios de Cádiz');
    expect(document.title).toBe('Municipios de Cádiz · Transportes Levante');
    expect(pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe(
      '45 municipios',
    );
    expect([...pagina_.querySelectorAll('th')].map((th) => th.textContent?.trim())).toEqual([
      'Código INE',
      'Municipio',
      'Acciones',
    ]);
    expect(codigos(pagina_)).toEqual(municipios(1, 10).map((municipio) => municipio.code));
    // Los municipios no son enlaces: solo el texto
    expect(pagina_.querySelector('tbody a')).toBeNull();
    expect(pagina_.textContent).toContain('Municipio 1');

    // Migas: los dos niveles anteriores enlazan y la provincia es la actual
    const migas = pagina_.querySelector('tl-migas-pan nav')!;
    expect([...migas.querySelectorAll('a')].map((enlace) => enlace.getAttribute('href'))).toEqual([
      '/gestion-territorial',
      '/gestion-territorial/01',
    ]);
    expect(migas.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe(
      'Municipios de Cádiz',
    );

    // Solo los municipios paginan en el servidor
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    expect(await paginador.getRangeLabel()).toBe('1–10 de 45');
    const tamanos = await (
      await documentos.getChildLoader('mat-paginator')
    ).getHarness(MatSelectHarness);
    await tamanos.open();
    expect(
      await Promise.all((await tamanos.getOptions()).map((opcion) => opcion.getText())),
    ).toEqual(['5', '10', '25', '50', '100']);

    // La ayuda explica el código INE municipal
    pagina_.querySelector<HTMLButtonElement>('th button.c-tabla__ayuda')!.click();
    await harness.fixture.whenStable();
    expect(pagina_.querySelector('.c-tabla__explicacion')?.textContent).toContain(
      'Código de cinco dígitos formado por los dos de la provincia y tres propios del municipio.',
    );
  });

  it('pide otra página y otro tamaño de página al servidor', async () => {
    await abrir();
    const paginador = await documentos.getHarness(MatPaginatorHarness);

    const siguiente = paginador.goToNextPage();
    await responderPagina({ ...PRIMERA_PAGINA, page: '1' }, pagina(municipios(11, 20), 1, 10));
    await siguiente;
    await harness.fixture.whenStable();
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11011', '11012']);
    expect(await paginador.getRangeLabel()).toBe('11–20 de 45');

    // Un tamaño nuevo reinicia la página
    const tamanio = paginador.setPageSize(25);
    await responderPagina({ ...PRIMERA_PAGINA, size: '25' }, pagina(municipios(1, 25), 0, 25));
    await tamanio;
    await harness.fixture.whenStable();
    expect(codigos(pagina_).length).toBe(25);
  });

  it('ordena por nombre en el servidor, en ambos sentidos, reiniciando la página', async () => {
    await abrir();
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    const siguiente = paginador.goToNextPage();
    await responderPagina({ ...PRIMERA_PAGINA, page: '1' }, pagina(municipios(11, 20), 1, 10));
    await siguiente;

    // Ordenar vuelve a la primera página y marca el encabezado
    botonDe(pagina_.querySelector('thead')!, 'Municipio').click();
    await responderPagina({ ...PRIMERA_PAGINA, sort: 'name' }, pagina(municipios(1, 10), 0, 10));
    expect(pagina_.querySelectorAll('th')[1]!.getAttribute('aria-sort')).toBe('ascending');

    botonDe(pagina_.querySelector('thead')!, 'Municipio').click();
    await responderPagina(
      { ...PRIMERA_PAGINA, sort: 'name', order: 'desc' },
      pagina(municipios(36, 45), 0, 10),
    );
    expect(pagina_.querySelectorAll('th')[1]!.getAttribute('aria-sort')).toBe('descending');
    expect(pagina_.querySelectorAll('th')[0]!.getAttribute('aria-sort')).toBe('none');
  });

  it('busca en el servidor tras una espera, reinicia la página y descarta respuestas anteriores', async () => {
    await abrir();
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    const siguiente = paginador.goToNextPage();
    await responderPagina({ ...PRIMERA_PAGINA, page: '1' }, pagina(municipios(11, 20), 1, 10));
    await siguiente;

    // Mientras se escribe no consulta: espera 300 ms desde la última tecla
    buscar('a');
    await ciclos(3);
    expect(http.match(paginaPedida({ search: 'a' })).length).toBe(0);
    await new Promise((resolver) => setTimeout(resolver, 380));
    await responderPagina({ ...PRIMERA_PAGINA, search: 'a' }, pagina(municipios(1, 10), 0, 10));
    // La búsqueda reinicia la página aunque se estuviera en la segunda
    expect(await paginador.getRangeLabel()).toBe('1–10 de 45');

    // Dos consultas en vuelo: la ordenación y una búsqueda posterior. Si la
    // búsqueda tarda más, su respuesta se descarta y no pisa la ordenada.
    buscar('al');
    await new Promise((resolver) => setTimeout(resolver, 380));
    const consultaAnterior = http.expectOne(paginaPedida({ search: 'al', sort: 'code' }));
    botonDe(pagina_.querySelector('thead')!, 'Municipio').click();
    await responderPagina(
      { ...PRIMERA_PAGINA, search: 'al', sort: 'name' },
      pagina(municipios(21, 30), 0, 10),
    );
    // Llega tarde la de la consulta anterior: no cambia lo que se ve
    consultaAnterior.flush(pagina(municipios(1, 10), 0, 10));
    await harness.fixture.whenStable();
    await ciclos();
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11021', '11022']);
    expect(pagina_.querySelector('.c-tabla__carga')).toBeNull();
  });

  it('conserva la búsqueda, la página, el tamaño y la ordenación al salir y volver', async () => {
    await abrir();
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    buscar('al');
    await new Promise((resolver) => setTimeout(resolver, 380));
    await responderPagina({ ...PRIMERA_PAGINA, search: 'al' }, pagina(municipios(1, 10), 0, 10));
    botonDe(pagina_.querySelector('thead')!, 'Municipio').click();
    await responderPagina(
      { ...PRIMERA_PAGINA, search: 'al', sort: 'name' },
      pagina(municipios(1, 10), 0, 10),
    );
    const siguiente = paginador.goToNextPage();
    await responderPagina(
      { ...PRIMERA_PAGINA, search: 'al', sort: 'name', page: '1' },
      pagina(municipios(11, 20), 1, 10),
    );
    await siguiente;

    // Recargar equivale a salir y volver: todo se pide como se dejó
    await harness.navigateByUrl('/');
    await harness.navigateByUrl('/gestion-territorial/01/11');
    await servirPantalla(
      ANDALUCIA,
      CADIZ,
      { ...PRIMERA_PAGINA, search: 'al', sort: 'name', page: '1' },
      pagina(municipios(11, 20), 1, 10),
    );
    pagina_ = harness.routeNativeElement!;

    expect(pagina_.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('al');
    expect(pagina_.querySelectorAll('th')[1]!.getAttribute('aria-sort')).toBe('ascending');
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11011', '11012']);
    expect(JSON.parse(sessionStorage.getItem('gestion-territorial:municipios:11')!)).toEqual({
      busqueda: 'al',
      pagina: 2,
      tamanoPagina: 10,
      orden: 'name',
      direccion: 'asc',
    });
  });

  it('no ofrece eliminar un municipio que es capital y explica el motivo en la fila', async () => {
    // La capital va en la primera página para poder actuar sobre su fila
    await abrir(
      '/gestion-territorial/01/11',
      ANDALUCIA,
      CADIZ,
      pagina([municipio(1), CADIZ_CAPITAL, ...municipios(2, 10)], 0, 10),
    );
    const capital = filaPorCodigo(pagina_, '11012');
    // El servidor no permite eliminarla: la acción se ofrece como no disponible
    // y el motivo que calcula se lee en la fila, como descripción del botón
    const eliminar = botonDe(capital, 'Eliminar');
    expect(eliminar.disabled).toBe(true);
    const motivo = capital.querySelector<HTMLElement>('.l-gestion__motivo')!;
    expect(motivo.textContent?.trim()).toBe('No se puede eliminar: es la capital de su provincia.');
    expect(eliminar.getAttribute('aria-describedby')).toBe(motivo.id);
    expect(document.getElementById(motivo.id)).toBe(motivo);
    // Los municipios ordinarios conservan la acción disponible y sin motivo
    const ordinario = filaPorCodigo(pagina_, '11001');
    expect(botonDe(ordinario, 'Eliminar').disabled).toBe(false);
    expect(ordinario.querySelector('.l-gestion__motivo')).toBeNull();
    expect(pagina_.querySelectorAll('.l-gestion__motivo').length).toBe(1);

    // Pulsar donde no está disponible no abre diálogo ni pide nada al servidor
    eliminar.click();
    await harness.fixture.whenStable();
    expect(await documentos.hasHarness(MatDialogHarness)).toBe(false);
    expect(await documentos.hasHarness(MatSnackBarHarness)).toBe(false);
    http.expectNone({ method: 'DELETE', url: '/api/municipalities/11012' });
  });

  it('el vacío de una búsqueda ofrece borrarla y vuelve a pedir la página sin filtro', async () => {
    await abrir();
    buscar('zzz');
    await new Promise((resolver) => setTimeout(resolver, 380));
    await responderPagina({ ...PRIMERA_PAGINA, search: 'zzz' }, pagina([], 0, 10, 0));

    expect(textoDelVacio(pagina_)).toBe(
      'No hay municipios que coincidan con la búsqueda. Borrar búsqueda',
    );
    botonDe(pagina_, 'Borrar búsqueda').click();
    await harness.fixture.whenStable();
    expect(pagina_.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
    expect(document.activeElement).toBe(pagina_.querySelector('input[type="search"]'));
    await responderPagina(PRIMERA_PAGINA, pagina(municipios(1, 10), 0, 10));
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11001', '11002']);
  });

  it('distingue homónimos con el mismo INE en la tabla y al borrar el segundo', async () => {
    const uno = municipio(1, { sameNameAndCode: true });
    const dos = { ...uno, id: 83 };
    await abrir('/gestion-territorial/01/11', ANDALUCIA, CADIZ, pagina([uno, dos], 0, 10, 2));
    const filas = pagina_.querySelectorAll('tbody tr');
    expect(filas[0]!.textContent).toContain('Municipio 1 · ID 1');
    expect(filas[1]!.textContent).toContain('Municipio 1 · ID 83');
    botonDe(filas[1]! as HTMLElement, 'Eliminar').click();
    const confirmacion = await documentos.getHarness(MatDialogHarness);
    expect(await confirmacion.getText()).toContain('«Municipio 1 · ID 83»');
    await (await confirmacion.getHarness(MatButtonHarness.with({ text: 'Eliminar' }))).click();
    await responder({ method: 'DELETE', url: '/api/municipalities/11001?id=83' }, null, 204);
    await responderPagina(PRIMERA_PAGINA, pagina([municipio(1)], 0, 10, 1));
    expect(pagina_.textContent).not.toContain('ID 83');
  });

  it('elimina un municipio ordinario solo al confirmar y vuelve a leer la página', async () => {
    await abrir();
    botonDe(filaPorCodigo(pagina_, '11001'), 'Eliminar').click();
    await harness.fixture.whenStable();
    const confirmacion = await documentos.getHarness(MatDialogHarness);
    expect(await confirmacion.getAriaLabel()).toBe('Eliminar municipio');
    expect(await confirmacion.getText()).toContain('¿Seguro que quieres eliminar «Municipio 1»?');
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    http.expectNone({ method: 'DELETE', url: '/api/municipalities/11001?id=1' });

    // Como ocurre con teclado: «Eliminar» tiene el foco al abrirse la confirmación
    const eliminar = botonDe(filaPorCodigo(pagina_, '11001'), 'Eliminar');
    eliminar.focus();
    eliminar.click();
    await harness.fixture.whenStable();
    // La baja ordinaria no expresa la confirmación de la última capital
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder(bajaOrdinaria('11001'), null, 204);
    await responderPagina(PRIMERA_PAGINA, pagina(municipios(2, 11), 0, 10, TOTAL - 1));
    expect(codigos(pagina_)).not.toContain('11001');
    expect(await textoDelUltimoAviso()).toContain('«Municipio 1» se ha eliminado.');
    // La fila eliminada deja el foco en la acción de la que pasa a ocupar su lugar y allí se queda
    await expect
      .poll(() => document.activeElement)
      .toBe(botonDe(filaPorCodigo(pagina_, '11002'), 'Editar'));
    await harness.fixture.whenStable();
    expect(document.activeElement).toBe(botonDe(filaPorCodigo(pagina_, '11002'), 'Editar'));
  });

  it('el diálogo de alta abre con el foco en el código INE, no en la cruz', async () => {
    const geometria = darGeometria();
    try {
      await abrir();
      botonDe(pagina_, 'Nuevo municipio').click();
      await documentos.getHarness(MatDialogHarness);

      await expect
        .poll(() => document.activeElement?.getAttribute('formcontrolname'))
        .toBe('codigo');

      await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
      await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    } finally {
      geometria.mockRestore();
    }
  });

  it('elimina la última capital solo con la confirmación expresa', async () => {
    const unica = {
      ...municipio(1),
      code: '98001',
      name: 'Última capital',
      provinceCode: '98',
      canDelete: false,
      deleteBlockedReason: 'es la capital y el último municipio de su provincia',
      lastCapital: true,
    };
    await abrir(
      '/gestion-territorial/97/98',
      PRUEBA,
      PROVINCIA_DE_PRUEBA,
      pagina([unica], 0, 10, 1),
    );
    // La última capital no admite la eliminación ordinaria, pero sí la excepcional:
    // su acción sigue disponible y la fila explica que pide una confirmación expresa
    const fila = filaPorCodigo(pagina_, '98001');
    expect(botonDe(fila, 'Eliminar').disabled).toBe(false);
    const motivo = fila.querySelector<HTMLElement>('.l-gestion__motivo')!;
    // El motivo del servidor, tal cual, con mayúscula inicial y seguido de lo que exige su eliminación excepcional
    expect(motivo.textContent?.trim()).toBe(
      'Es la capital y el último municipio de su provincia: eliminarla pide una confirmación expresa.',
    );
    expect(botonDe(fila, 'Eliminar').getAttribute('aria-describedby')).toBe(motivo.id);
    botonDe(fila, 'Eliminar').click();
    await harness.fixture.whenStable();

    const confirmacion = await documentos.getHarness(MatDialogHarness);
    expect(await confirmacion.getAriaLabel()).toBe('Eliminar la última capital');
    expect(await confirmacion.getText()).toContain(
      '«Última capital» es la capital y el último municipio de «Provincia de prueba»',
    );
    // La confirmación expresa es destructiva
    expect(
      document
        .querySelector('mat-dialog-container .confirmacion__aceptar--peligroso')
        ?.textContent?.trim(),
    ).toBe('Eliminar');
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder(bajaExcepcional('98001'), null, 204);
    await responderPagina(
      { provinceCode: '98', page: '0', size: '10', sort: 'code', order: 'asc', search: null },
      pagina([], 0, 10, 0),
    );
    expect(pagina_.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe(
      'Esta provincia no tiene municipios.',
    );
    expect(await textoDelUltimoAviso()).toContain('«Última capital» se ha eliminado.');
    // Era la única fila: el foco pasa al botón de alta
    await expect.poll(() => document.activeElement).toBe(botonDe(pagina_, 'Nuevo municipio'));
  });

  it('si desaparece la última fila de una página, recupera la anterior disponible', async () => {
    await abrir(
      '/gestion-territorial/01/11',
      ANDALUCIA,
      CADIZ,
      pagina(municipios(1, 10), 0, 10, 11),
    );
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    const siguiente = paginador.goToNextPage();
    await responderPagina({ ...PRIMERA_PAGINA, page: '1' }, pagina([municipio(11)], 1, 10, 11));
    await siguiente;

    botonDe(filaPorCodigo(pagina_, '11011'), 'Eliminar').click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder(bajaOrdinaria('11011'), null, 204);
    // La página 2 se ha quedado vacía: se vuelve a pedir la anterior
    await responderPagina({ ...PRIMERA_PAGINA, page: '0' }, pagina(municipios(1, 10), 0, 10, 10));
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11001', '11002']);
    // La fila eliminada era la primera de su página: el foco pasa a la última de la anterior
    await expect
      .poll(() => document.activeElement)
      .toBe(botonDe(filaPorCodigo(pagina_, '11010'), 'Editar'));
  });

  it('crea un municipio desde el diálogo, con el prefijo de la provincia, y lo refleja', async () => {
    await abrir();
    botonDe(pagina_, 'Nuevo municipio').click();
    await harness.fixture.whenStable();
    expect(await (await documentos.getHarness(MatDialogHarness)).getText()).toContain(
      'Provincia: Cádiz · Andalucía',
    );
    escribirEnDialogo('codigo', '099');
    escribirEnDialogo('nombre', 'Nuevo');
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
    http
      .expectOne({ method: 'POST', url: '/api/municipalities' })
      .flush({ ...municipio(99), name: 'Nuevo' }, { status: 201, statusText: '' });
    await responderPagina(PRIMERA_PAGINA, pagina(municipios(1, 10), 0, 10, TOTAL + 1));
    expect(await textoDelUltimoAviso()).toContain('«Nuevo» se ha creado.');
  });

  it('edita el nombre de un municipio desde el diálogo', async () => {
    await abrir();
    botonDe(filaPorCodigo(pagina_, '11001'), 'Editar').click();
    http.expectOne('/api/provinces').flush([]);
    await harness.fixture.whenStable();
    escribirEnDialogo('nombre', 'Renombrado');
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
    http
      .expectOne({ method: 'PATCH', url: '/api/municipalities/11001?id=1' })
      .flush({ ...municipio(1), name: 'Renombrado' }, { status: 200, statusText: '' });
    await responderPagina(
      PRIMERA_PAGINA,
      pagina([{ ...municipio(1), name: 'Renombrado' }, ...municipios(2, 10)], 0, 10),
    );
    expect(filaPorCodigo(pagina_, '11001').textContent).toContain('Renombrado');
    expect(await textoDelUltimoAviso()).toContain('«Renombrado» se ha actualizado.');
  });

  it('avisa cuando la página no se puede cargar y permite reintentar', async () => {
    harness = await RouterTestingHarness.create('/gestion-territorial/01/11');
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    await responder({ method: 'GET', url: '/api/provinces/11' }, CADIZ);
    await responder({ method: 'GET', url: '/api/communities/01' }, ANDALUCIA);
    await responder(paginaPedida(PRIMERA_PAGINA), null, 500);
    pagina_ = harness.routeNativeElement!;

    // Solo queda el aviso con el reintento: nada que diga que la provincia está vacía
    const aviso = pagina_.querySelector('[role="alert"]')!;
    expect(aviso.textContent).toContain(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
    expect(pagina_.querySelector('tl-tabla')).toBeNull();
    expect(pagina_.textContent).not.toContain('Esta provincia no tiene municipios.');
    expect(pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('');

    botonDe(aviso, 'Reintentar').focus();
    botonDe(aviso, 'Reintentar').click();
    await responderPagina(PRIMERA_PAGINA, pagina(municipios(1, 10), 0, 10));
    expect(pagina_.querySelector('[role="alert"]')).toBeNull();
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11001', '11002']);
    expect(pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe(
      `${TOTAL} municipios`,
    );
    // El aviso que tenía el foco desapareció: lo recoge el listado
    await expect.poll(() => document.activeElement).toBe(focoDelListado(pagina_));
  });

  it('con un resultado vacío, cambiar el tamaño de página no le quita el foco al paginador', async () => {
    await abrir('/gestion-territorial/97/99', PRUEBA, PROVINCIA_VACIA, pagina([], 0, 10, 0));
    expect(pagina_.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe(
      'Esta provincia no tiene municipios.',
    );

    // El foco queda en el desplegable de tamaño, como al cambiarlo con teclado
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    const desplegable = pagina_.querySelector('mat-paginator mat-select')!;
    const cambio = paginador.setPageSize(25);
    await responderPagina(
      { ...PRIMERA_PAGINA, provinceCode: '99', size: '25' },
      pagina([], 0, 25, 0),
    );
    await cambio;
    await harness.fixture.whenStable();

    // La recarga no destruyó el paginador: el desplegable conserva el foco
    expect(pagina_.querySelector('mat-paginator mat-select')).toBe(desplegable);
    expect(document.activeElement).toBe(desplegable);
    expect(await paginador.getPageSize()).toBe(25);
  });

  it('con un resultado vacío, si falla la recarga queda solo el aviso, sin decir que la provincia está vacía', async () => {
    await abrir('/gestion-territorial/97/99', PRUEBA, PROVINCIA_VACIA, pagina([], 0, 10, 0));
    botonDe(pagina_.querySelector('thead')!, 'Municipio').click();
    await responder(
      paginaPedida({ ...PRIMERA_PAGINA, provinceCode: '99', sort: 'name' }),
      null,
      500,
    );

    // No hay filas que conservar: como en la primera lectura, solo queda el aviso
    expect(pagina_.querySelector('[role="alert"]')?.textContent).toContain(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
    expect(pagina_.querySelector('tl-tabla')).toBeNull();
    expect(pagina_.textContent).not.toContain('Esta provincia no tiene municipios.');
    expect(pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('');
  });

  it('si falla una recarga con filas ya leídas, las conserva bajo el aviso sin perder el foco', async () => {
    await abrir();
    // El foco está en la ordenación del encabezado, como al ordenar con teclado
    const orden = botonDe(pagina_.querySelector('thead')!, 'Municipio');
    orden.focus();
    orden.click();
    await responder(paginaPedida({ ...PRIMERA_PAGINA, sort: 'name' }), null, 500);

    // El aviso sale sobre las filas ya leídas: el listado se queda y el foco con él
    const aviso = pagina_.querySelector('[role="alert"]')!;
    expect(aviso.textContent).toContain(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11001', '11002']);
    expect(pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe(
      `${TOTAL} municipios`,
    );
    expect(document.activeElement).toBe(orden);

    // Lo mismo con el foco en el paginador
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    const siguiente = pagina_.querySelector<HTMLButtonElement>(
      'button[aria-label="Página siguiente"]',
    )!;
    siguiente.focus();
    const cambio = paginador.goToNextPage();
    await responder(paginaPedida({ ...PRIMERA_PAGINA, sort: 'name', page: '1' }), null, 500);
    await cambio;
    await harness.fixture.whenStable();
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11001', '11002']);
    expect(document.activeElement).toBe(siguiente);

    // Reintentar vuelve a pedir la consulta que falló y, sin aviso ya, lleva el foco al listado
    botonDe(aviso, 'Reintentar').focus();
    botonDe(aviso, 'Reintentar').click();
    await responderPagina(
      { ...PRIMERA_PAGINA, sort: 'name', page: '1' },
      pagina(municipios(11, 20), 1, 10),
    );
    expect(pagina_.querySelector('[role="alert"]')).toBeNull();
    expect(codigos(pagina_).slice(0, 2)).toEqual(['11011', '11012']);
    await expect.poll(() => document.activeElement).toBe(focoDelListado(pagina_));
  });

  it('no conserva las filas ya leídas si falla la lectura de otra provincia', async () => {
    await abrir();
    // Se baja a otra provincia de la misma comunidad y su lectura falla
    const cordoba: Provincia = {
      ...CADIZ,
      code: '14',
      name: 'Córdoba',
      capitalCode: '14021',
      capitalId: 21,
      capitalName: 'Córdoba',
    };
    await harness.navigateByUrl('/gestion-territorial/01/14');
    await responder({ method: 'GET', url: '/api/provinces/14' }, cordoba);
    await responder({ method: 'GET', url: '/api/communities/01' }, ANDALUCIA);
    await responder(paginaPedida({ ...PRIMERA_PAGINA, provinceCode: '14' }), null, 500);
    pagina_ = harness.routeNativeElement!;

    // Las de Cádiz no son sus municipios: queda solo el aviso, como si nada se hubiera leído
    expect(pagina_.querySelector('h1')?.textContent?.trim()).toBe('Municipios de Córdoba');
    expect(pagina_.querySelector('tl-tabla')).toBeNull();
    expect(pagina_.querySelector('[role="alert"]')).not.toBeNull();
    expect(pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('');
  });

  it('si falla la relectura tras eliminar, el foco no se pierde y el reintento lo lleva al listado', async () => {
    await abrir();
    const eliminar = botonDe(filaPorCodigo(pagina_, '11001'), 'Eliminar');
    eliminar.focus();
    eliminar.click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder(bajaOrdinaria('11001'), null, 204);
    await responder(paginaPedida(PRIMERA_PAGINA), null, 500);

    // La fila sigue bajo el aviso y el foco en su acción: el listado no desapareció
    expect(pagina_.querySelector('[role="alert"]')).not.toBeNull();
    expect(codigos(pagina_)).toContain('11001');
    await expect.poll(() => document.activeElement).toBe(eliminar);

    // Al reintentar, el aviso desaparece y el foco pasa al listado
    botonDe(pagina_.querySelector('[role="alert"]')!, 'Reintentar').click();
    await responderPagina(PRIMERA_PAGINA, pagina(municipios(2, 11), 0, 10, TOTAL - 1));
    expect(codigos(pagina_)).not.toContain('11001');
    await expect.poll(() => document.activeElement).toBe(focoDelListado(pagina_));
  });

  it('mientras carga no afirma cuántos municipios hay, no ordena y no pagina', async () => {
    harness = await RouterTestingHarness.create('/gestion-territorial/01/11');
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    pagina_ = harness.routeNativeElement!;

    // La lectura se responde antes de comprobar nada: una petición abierta arrastraría su fallo a las pruebas siguientes
    const duranteLaCarga = {
      recuento: pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim(),
      vacio: pagina_.querySelector('.c-tabla__vacio')?.textContent?.trim(),
      rolDelVacio: pagina_.querySelector('.c-tabla__vacio')?.getAttribute('role'),
      flechaDeOrden: pagina_.querySelector('th .c-tabla__flecha') !== null,
      paginador: pagina_.querySelector('mat-paginator') !== null,
      ordenAria: [...pagina_.querySelectorAll('th[aria-sort]')].map((th) =>
        th.getAttribute('aria-sort'),
      ),
    };
    await servirPantalla(ANDALUCIA, CADIZ, PRIMERA_PAGINA, pagina(municipios(1, 10), 0, 10));

    expect(duranteLaCarga.recuento).toBe('');
    expect(duranteLaCarga.vacio).toBe('Cargando…');
    expect(duranteLaCarga.rolDelVacio).toBe('status');
    expect(duranteLaCarga.flechaDeOrden).toBe(false);
    expect(duranteLaCarga.paginador).toBe(false);
    expect(duranteLaCarga.ordenAria).toEqual(['none', 'none']);
    expect(pagina_.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe(
      `${TOTAL} municipios`,
    );
    expect(pagina_.querySelector('th .c-tabla__flecha')).not.toBeNull();
    expect(pagina_.querySelector('mat-paginator')).not.toBeNull();
  });
});
