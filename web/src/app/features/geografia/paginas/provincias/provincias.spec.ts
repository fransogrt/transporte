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
import { MatAutocompleteHarness } from '@angular/material/autocomplete/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { firstValueFrom } from 'rxjs';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { Component } from '@angular/core';
import { Router, Routes, TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import {
  Comunidad,
  Municipio,
  Provincia,
  ZonaLogistica,
} from '../../../../api/catalog/catalog.model';
import { TituloDocumento } from '../../../../core/titulo-documento/titulo-documento';

@Component({ template: '<p>inicio</p>' })
class InicioFalsa {}

const ANDALUCIA: Comunidad = {
  code: '01',
  name: 'Andalucía',
  childCount: 4,
  canDelete: false,
  deleteBlockedReason: 'tiene 4 provincias',
};

const CATALUNA: Comunidad = {
  code: '09',
  name: 'Cataluña',
  childCount: 0,
  canDelete: true,
  deleteBlockedReason: null,
};

const ZONAS: ZonaLogistica[] = [
  { id: 1, name: 'Andalucía', centerId: 21, centerCode: '14021' },
  { id: 2, name: 'Levante', centerId: 250, centerCode: '46250' },
];

function provincia(
  code: string,
  name: string,
  zona: ZonaLogistica,
  capital: string | null,
  municipios: number,
): Provincia {
  return {
    code,
    name,
    communityCode: '01',
    zoneId: zona.id,
    capitalCode: capital,
    capitalId: capital ? Number(capital.slice(2)) : null,
    zoneCenterId: zona.centerId,
    zoneCenterCode: zona.centerCode,
    capitalName: capital === '04013' ? 'Almería' : capital === '14021' ? 'Córdoba' : null,
    zoneName: zona.name,
    childCount: municipios,
    canDelete: municipios === 0,
    deleteBlockedReason: municipios === 0 ? null : `tiene ${municipios} municipios`,
  };
}

/** Municipios de Cádiz que el diálogo ofrece como capital. */
const MUNICIPIOS_DE_CADIZ: Municipio[] = [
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
  {
    id: 2,
    code: '11002',
    name: 'Alcalá del Valle',
    provinceCode: '11',
    canDelete: true,
    deleteBlockedReason: null,
    sameNameAndCode: false,
    lastCapital: false,
  },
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
];

const PROVINCIAS: Provincia[] = [
  provincia('04', 'Almería', ZONAS[0]!, '04013', 22),
  provincia('11', 'Cádiz', ZONAS[0]!, '11012', 44),
  provincia('14', 'Córdoba', ZONAS[0]!, '14021', 75),
  provincia('18', 'Granada', ZONAS[1]!, null, 0),
  provincia('23', 'Jaén', ZONAS[0]!, '23050', 97),
];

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

function buscar(pagina: Element, valor: string): void {
  const entrada = pagina.querySelector<HTMLInputElement>('input[type="search"]')!;
  entrada.value = valor;
  entrada.dispatchEvent(new Event('input', { bubbles: true }));
}

function dialogo(): HTMLElement {
  return document.querySelector<HTMLElement>('mat-dialog-container')!;
}

/** El diálogo abierto cuyo nombre accesible es el dado. */
function dialogoConTitulo(titulo: string): HTMLElement {
  return [...document.querySelectorAll<HTMLElement>('mat-dialog-container')].find(
    (abierto) => abierto.getAttribute('aria-label') === titulo,
  )!;
}

function campoDelDialogo(campo: string): HTMLInputElement {
  return dialogo().querySelector<HTMLInputElement>(`input[formControlName="${campo}"]`)!;
}

/** Un campo del diálogo que puede no existir, como el código INE al editar. */
function campoDelDialogoOrNull(campo: string): HTMLInputElement | null {
  return dialogo().querySelector<HTMLInputElement>(`input[formControlName="${campo}"]`);
}

/** Un control del diálogo por su campo: un `input` o un `mat-select`. */
function controlDelDialogo(campo: string): HTMLElement {
  return dialogo().querySelector<HTMLElement>(`[formcontrolname="${campo}"]`)!;
}

/** El aviso del diálogo, que recibe el foco cuando el servidor no señala ningún campo. */
function avisoDelDialogo(): HTMLElement | null {
  return dialogo().querySelector<HTMLElement>('.dialogo-provincia__error[tabindex="-1"]');
}

/** El contenedor del diálogo, en el que el foco espera mientras envía. */
const CONTENEDOR_DEL_DIALOGO = 'MAT-DIALOG-CONTAINER';

/** Espera a que termine la apertura del diálogo: Material lleva entonces el foco a su primer control. */
async function aperturaTerminada(): Promise<void> {
  // En este DOM de pruebas, que no da geometría a los controles, ese foco es el del contenedor;
  // si llegara después del guardado, pisaría el foco que se quiere comprobar
  const contenedor = document.querySelector('mat-dialog-container')!;
  await firstValueFrom(TestBed.inject(MatDialog).getDialogById(contenedor.id)!.afterOpened());
  await ciclos();
}

/**
 * Textos de las opciones que ofrece un autocompletado. Sin coincidencias el
 * panel se oculta y no ofrece ninguna.
 */
async function opcionesDe(autocompletado: MatAutocompleteHarness): Promise<string[]> {
  // Tras escribir, el panel repinta sus opciones en las tareas siguientes: se
  // espera hasta que se abre o se agota la espera si no hay coincidencias
  for (let espera = 0; espera < 10 && !(await autocompletado.isOpen()); espera++) {
    await ciclos();
  }
  if (!(await autocompletado.isOpen())) {
    return [];
  }
  return Promise.all((await autocompletado.getOptions()).map((opcion) => opcion.getText()));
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
    loadComponent: () => import('./provincias').then((modulo) => modulo.Provincias),
  },
  {
    path: 'gestion-territorial/:codigoComunidad/:codigoProvincia',
    title: 'Municipios',
    loadComponent: () => import('../municipios/municipios').then((modulo) => modulo.Municipios),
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

/** La lectura de provincias lleva el código de la comunidad en la consulta. */
const PROVINCIAS_PEDIDAS = (req: HttpRequest<unknown>): boolean =>
  req.method === 'GET' && req.url === '/api/provinces';

describe('Provincias de una comunidad', () => {
  let harness: RouterTestingHarness;
  let pagina: Element;
  let documentos: HarnessLoader;
  let http: HttpTestingController;

  /** Responde a una petición ya pedida y deja que la pantalla se estabilice. */
  async function responder(
    match: string | RequestMatch | ((req: HttpRequest<unknown>) => boolean),
    cuerpo: NonNullable<Parameters<TestRequest['flush']>[0]> | null,
    estado = 200,
  ): Promise<TestRequest> {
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
    return peticion!;
  }

  /** Responde a la lectura de la comunidad y de sus provincias. */
  async function servirListado(comunidad: Comunidad, provincias: Provincia[]): Promise<void> {
    await responder({ method: 'GET', url: `/api/communities/${comunidad.code}` }, comunidad);
    await responder(PROVINCIAS_PEDIDAS, provincias);
  }

  async function abrir(
    url = '/gestion-territorial/01',
    comunidad: Comunidad = ANDALUCIA,
    provincias: Provincia[] = PROVINCIAS,
  ): Promise<void> {
    const navegando = RouterTestingHarness.create(url);
    harness = await navegando;
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    await servirListado(comunidad, provincias);
    pagina = harness.routeNativeElement!;
  }

  /** Abre la edición de una provincia y responde a las consultas del diálogo. */
  async function editarEnDialogo(codigo: string, municipios: Municipio[]): Promise<void> {
    botonDe(filaPorCodigo(pagina, codigo), 'Editar').click();
    await harness.fixture.whenStable();
    await responder({ method: 'GET', url: '/api/logistic-zones' }, ZONAS);
    await responder({ method: 'GET', url: '/api/communities' }, [ANDALUCIA, CATALUNA]);
    await responder({ method: 'GET', url: `/api/provinces/${codigo}/municipalities` }, municipios);
  }

  /** Cancelar con cambios pide confirmación; al descartar, el diálogo se cierra. */
  async function descartarCambiosDelDialogo(): Promise<void> {
    botonDe(dialogo(), 'Cancelar').click();
    await harness.fixture.whenStable();
    botonDe(dialogoConTitulo('Descartar cambios'), 'Descartar').click();
    await expect.poll(() => document.querySelector('mat-dialog-container') === null).toBe(true);
  }

  async function guardarEnDialogo(): Promise<void> {
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
    await harness.fixture.whenStable();
  }

  /** Pulsa «Guardar» con el foco en el botón, como al pulsarlo con teclado o con ratón. */
  async function guardarEnDialogoConFoco(): Promise<void> {
    const guardar = await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }));
    await guardar.focus();
    await guardar.click();
    await harness.fixture.whenStable();
  }

  async function elegirEn(desplegable: MatSelectHarness, texto: string): Promise<void> {
    await desplegable.open();
    await desplegable.clickOptions({ text: texto });
    await harness.fixture.whenStable();
  }

  async function textoDelUltimoAviso(): Promise<string> {
    const avisos = await documentos.getAllHarnesses(MatSnackBarHarness);
    return (await avisos[avisos.length - 1]!.host()).text();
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

  afterEach(async () => {
    TestBed.inject(MatSnackBar).dismiss();
    http.verify();
  });

  it('muestra las provincias de la comunidad con su capital, su zona y las migas navegables', async () => {
    await abrir();

    // La pantalla tiene un único título principal; la pestaña nombra su comunidad
    expect(pagina.querySelectorAll('h1').length).toBe(1);
    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Provincias de Andalucía');
    expect(document.title).toBe('Provincias de Andalucía · Transportes Levante');
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('5 provincias');
    expect([...pagina.querySelectorAll('th')].map((th) => th.textContent?.trim())).toEqual([
      'Código INE',
      'Provincia',
      'Capital',
      'Zona logística',
      'Municipios',
      'Acciones',
    ]);
    expect(codigos(pagina)).toEqual(['04', '11', '14', '18', '23']);
    const almeria = filaPorCodigo(pagina, '04');
    expect(almeria.textContent).toContain('Almería');
    expect(almeria.textContent).toContain('Andalucía (zona 1)');
    expect(almeria.textContent).toContain('22');
    // Una provincia sin capital lo muestra y sigue pudiendo eliminarse
    const granada = filaPorCodigo(pagina, '18');
    expect(granada.textContent).toContain('—');
    expect(granada.textContent).toContain('Levante (zona 2)');
    expect(pagina.querySelector('mat-paginator')).toBeNull();

    // Solo el nombre enlaza, a los municipios de la provincia
    expect(
      [...pagina.querySelectorAll<HTMLAnchorElement>('tbody a')].map((enlace) =>
        enlace.getAttribute('href'),
      ),
    ).toEqual(PROVINCIAS.map((provincia) => `/gestion-territorial/01/${provincia.code}`));
    expect(pagina.querySelectorAll('tbody tr')[0]!.querySelectorAll('a').length).toBe(1);

    // Las migas llevan a la raíz y marcan la comunidad como actual
    const migas = pagina.querySelector('tl-migas-pan nav')!;
    expect(migas.querySelector('a')?.getAttribute('href')).toBe('/gestion-territorial');
    expect(migas.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe(
      'Provincias de Andalucía',
    );
    expect(migas.textContent?.trim()).toBe('Comunidades autónomasProvincias de Andalucía');

    // La ayuda explica el código INE provincial
    pagina.querySelector<HTMLButtonElement>('th button.c-tabla__ayuda')!.click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector('.c-tabla__explicacion')?.textContent).toContain(
      'Código oficial de dos dígitos que forma el prefijo de sus municipios.',
    );
  });

  it('busca por nombre o código, sin tildes, y ordena sin volver a consultar', async () => {
    await abrir();

    buscar(pagina, 'CORDOBA');
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['14']);
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe(
      '1 de 5 provincias',
    );

    buscar(pagina, '04');
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['04']);

    // El nombre con tilde se encuentra sin escribirla
    buscar(pagina, 'jaen');
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['23']);

    buscar(pagina, 'zzz');
    await harness.fixture.whenStable();
    expect(textoDelVacio(pagina)).toBe(
      'No hay provincias que coincidan con la búsqueda. Borrar búsqueda',
    );
    // El vacío de una búsqueda ofrece borrarla: vuelven todas las filas y el foco, al buscador
    botonDe(pagina, 'Borrar búsqueda').click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
    expect(document.activeElement).toBe(pagina.querySelector('input[type="search"]'));

    botonDe(pagina.querySelector('thead')!, 'Municipios').click();
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['18', '04', '11', '14', '23']);
    botonDe(pagina.querySelector('thead')!, 'Municipios').click();
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['23', '14', '11', '04', '18']);
    http.verify();
  });

  it('conserva el estado de cada comunidad por separado al salir y volver', async () => {
    await abrir();
    buscar(pagina, 'CADIZ');
    await harness.fixture.whenStable();

    // En otra comunidad el listado empieza limpio
    await harness.navigateByUrl('/gestion-territorial/09');
    await servirListado(CATALUNA, []);
    pagina = harness.routeNativeElement!;
    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Provincias de Cataluña');
    expect(document.title).toBe('Provincias de Cataluña · Transportes Levante');
    expect(pagina.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
    expect(pagina.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe(
      'Esta comunidad no tiene provincias.',
    );

    await harness.navigateByUrl('/gestion-territorial/01');
    await servirListado(ANDALUCIA, PROVINCIAS);
    pagina = harness.routeNativeElement!;
    expect(pagina.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('CADIZ');
    expect(codigos(pagina)).toEqual(['11']);
    expect(JSON.parse(sessionStorage.getItem('gestion-territorial:provincias:01')!).busqueda).toBe(
      'CADIZ',
    );
  });

  it('crea una provincia que hereda la comunidad elegida', async () => {
    await abrir();
    botonDe(pagina, 'Nueva provincia').click();
    await harness.fixture.whenStable();
    expect(await (await documentos.getHarness(MatDialogHarness)).getText()).toContain(
      'Comunidad: Andalucía',
    );
    await responder({ method: 'GET', url: '/api/logistic-zones' }, ZONAS);
    escribirEnDialogo('codigo', '98');
    escribirEnDialogo('nombre', 'De prueba');
    const desplegable = await documentos.getHarness(MatSelectHarness);
    await desplegable.open();
    await desplegable.clickOptions({ text: 'Levante' });
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
    await responder(
      { method: 'POST', url: '/api/provinces' },
      provincia('98', 'De prueba', ZONAS[1]!, null, 0),
      201,
    );

    await servirListado(ANDALUCIA, [
      ...PROVINCIAS,
      provincia('98', 'De prueba', ZONAS[1]!, null, 0),
    ]);
    expect(filaPorCodigo(pagina, '98').textContent).toContain('De prueba');
    expect(await textoDelUltimoAviso()).toContain('«De prueba» se ha creado.');
  });

  it('edita una provincia desde el diálogo, que carga sus opciones y solo envía lo que cambia', async () => {
    await abrir();
    await editarEnDialogo('18', []);
    // El código INE no se modifica: se lee como texto, sin campo, y no escribe nada
    expect(campoDelDialogoOrNull('codigo')).toBeNull();
    expect(dialogo().querySelector('.dialogo-provincia__fijo')?.textContent?.trim()).toBe(
      'Código INE: 18 (no se modifica)',
    );
    const [comunidad, zona] = await documentos.getAllHarnesses(MatSelectHarness);
    expect(await comunidad!.getValueText()).toBe('Andalucía');
    expect(await zona!.getValueText()).toBe('Levante');

    escribirEnDialogo('nombre', 'Granada renovada');
    await guardarEnDialogo();
    // La capital no cambió: no se envía
    const edicion = await responder(
      { method: 'PATCH', url: '/api/provinces/18' },
      provincia('18', 'Granada renovada', ZONAS[1]!, null, 0),
    );
    expect(edicion.request.body).toEqual({
      name: 'Granada renovada',
      communityCode: '01',
      zoneId: 2,
    });
    await expect.poll(() => document.querySelector('mat-dialog-container') === null).toBe(true);

    await servirListado(
      ANDALUCIA,
      PROVINCIAS.map((provincia) =>
        provincia.code === '18' ? { ...provincia, name: 'Granada renovada' } : provincia,
      ),
    );
    expect(filaPorCodigo(pagina, '18').textContent).toContain('Granada renovada');
    expect(await textoDelUltimoAviso()).toContain('«Granada renovada» se ha actualizado.');
  });

  it('distingue capitales con igual nombre e INE y permite cambiar entre ellas', async () => {
    await abrir();
    const capital = { ...MUNICIPIOS_DE_CADIZ[2]!, sameNameAndCode: true };
    await editarEnDialogo('11', [capital, { ...capital, id: 73 }]);
    const selector = await documentos.getHarness(MatAutocompleteHarness);
    await selector.clear();
    expect(await opcionesDe(selector)).toEqual(['Cádiz · ID 12 (11012)', 'Cádiz · ID 73 (11012)']);
    await (await selector.getOptions())[1]!.click();
    await guardarEnDialogo();
    const edicion = await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { ...provincia('11', 'Cádiz', ZONAS[0]!, '11012', 44), capitalId: 73 },
    );
    expect(edicion.request.body).toMatchObject({ capitalCode: '11012', capitalId: 73 });
    await servirListado(ANDALUCIA, PROVINCIAS);
  });

  it('sustituye la capital buscando entre los municipios de la provincia, sin tildes', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    // Muestra el nombre de la capital actual, no su código
    expect(campoDelDialogo('capital').value).toBe('Cádiz');

    const capital = await documentos.getHarness(MatAutocompleteHarness);
    // Sustituir es borrar la capital actual y buscar otra: escribir sin borrar
    // («CádizALCALA») no corresponde a ningún municipio
    await capital.enterText('ALCALA');
    expect(await opcionesDe(capital)).toEqual([]);
    // Con el campo vacío ofrece todos los municipios de la provincia, pero no
    // retirar la capital
    await capital.clear();
    expect(await opcionesDe(capital)).toEqual([
      'Alcalá de los Gazules (11001)',
      'Alcalá del Valle (11002)',
      'Cádiz (11012)',
    ]);
    await capital.enterText('ALCALA');
    expect(await opcionesDe(capital)).toEqual([
      'Alcalá de los Gazules (11001)',
      'Alcalá del Valle (11002)',
    ]);
    await (await capital.getOptions({ text: 'Alcalá de los Gazules (11001)' }))[0]!.click();
    await harness.fixture.whenStable();
    expect(campoDelDialogo('capital').value).toBe('Alcalá de los Gazules');

    await guardarEnDialogo();
    // Solo se envía la capital porque es lo único que cambia
    const edicion = await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      provincia('11', 'Cádiz', ZONAS[0]!, '11001', 44),
    );
    expect(edicion.request.body).toEqual({
      name: 'Cádiz',
      communityCode: '01',
      zoneId: 1,
      capitalCode: '11001',
      capitalId: 1,
    });
    // Guardada, la pantalla vuelve a leer el listado
    await servirListado(ANDALUCIA, PROVINCIAS);
    expect(filaPorCodigo(pagina, '11').textContent).toContain('Cádiz');
  });

  it('no ofrece retirar una capital asignada y rechaza una capital que no es de la lista', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    const capital = await documentos.getHarness(MatAutocompleteHarness);
    // Vacío, el campo ofrece los municipios de la provincia, nunca «Sin capital»
    await capital.clear();
    expect(await opcionesDe(capital)).not.toContain('Sin capital');
    await capital.enterText('a');
    expect(await opcionesDe(capital)).not.toContain('Sin capital');
    expect(await opcionesDe(capital)).toContain('Cádiz (11012)');

    // Un municipio de otra provincia no está en la lista
    await capital.clear();
    await capital.enterText('Burgos');
    expect(await opcionesDe(capital)).toEqual([]);
    await guardarEnDialogo();
    expect(dialogo().textContent).toContain('Elige un municipio de la propia provincia.');
    http.expectNone({ method: 'PATCH', url: '/api/provinces/11' });

    // Había cambios: antes de descartarlos pide confirmación
    await descartarCambiosDelDialogo();
    http.expectNone({ method: 'PATCH', url: '/api/provinces/11' });
  });

  it('confirma el cambio de comunidad antes de guardarlo', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    const [comunidad] = await documentos.getAllHarnesses(MatSelectHarness);
    await elegirEn(comunidad!, 'Cataluña');

    await guardarEnDialogo();
    const confirmacion = dialogoConTitulo('Cambiar de comunidad');
    expect(confirmacion.textContent).toContain('pasará de «Andalucía» a «Cataluña»');
    // Cambiar de comunidad es un aviso previo, no una pérdida sin recuperación: no es destructiva
    expect(
      confirmacion.querySelector(
        '.confirmacion__aceptar--peligroso, .confirmacion__detalle--peligroso',
      ),
    ).toBeNull();
    http.expectNone({ method: 'PATCH', url: '/api/provinces/11' });

    // Sin confirmar no se guarda y el diálogo conserva lo elegido
    botonDe(confirmacion, 'Cancelar').click();
    // La confirmación se cierra con una animación: se espera a que solo quede el diálogo de la provincia
    await expect.poll(() => document.querySelectorAll('mat-dialog-container').length).toBe(1);
    expect(document.querySelector('mat-dialog-container')!.textContent).toContain('Capital');
    http.expectNone({ method: 'PATCH', url: '/api/provinces/11' });
    expect(await comunidad!.getValueText()).toBe('Cataluña');

    await guardarEnDialogo();
    botonDe(dialogoConTitulo('Cambiar de comunidad'), 'Continuar').click();
    const edicion = await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      provincia('11', 'Cádiz', ZONAS[0]!, '11012', 44),
    );
    expect(edicion.request.body).toEqual({ name: 'Cádiz', communityCode: '09', zoneId: 1 });
    await servirListado(
      ANDALUCIA,
      PROVINCIAS.filter((provincia) => provincia.code !== '11'),
    );
    expect(codigos(pagina)).not.toContain('11');
  });

  it('conserva el formulario si el servidor rechaza el cambio', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    const [, zona] = await documentos.getAllHarnesses(MatSelectHarness);
    await elegirEn(zona!, 'Levante');

    await guardarEnDialogo();
    await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { detail: 'La zona indicada no existe.' },
      400,
    );

    // El servidor señala la zona: el error se lee junto a ella, marcada en error, y no en
    // el aviso del diálogo; lo elegido se conserva
    const campoZona = dialogo()
      .querySelector('mat-select[formControlName="zona"]')!
      .closest('mat-form-field')!;
    expect(campoZona.classList.contains('mat-form-field-invalid')).toBe(true);
    expect(campoZona.querySelector('mat-error')?.textContent?.trim()).toBe(
      'La zona indicada no existe.',
    );
    expect(dialogo().querySelector('.dialogo-provincia__error[role="alert"]')).toBeNull();
    expect(await zona!.getValueText()).toBe('Levante');
    await descartarCambiosDelDialogo();
  });

  it('lee junto a la capital el rechazo del servidor que se refiere a ella', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    // Una capital válida para el formulario que el servidor, aun así, rechaza
    escribirEnDialogo('capital', '11002');
    await guardarEnDialogo();
    const edicion = await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { detail: 'La capital debe ser un municipio de la propia provincia.' },
      400,
    );
    // La capital cambió respecto a la leída: se envía con el resto de campos
    expect(edicion.request.body).toEqual({
      name: 'Cádiz',
      communityCode: '01',
      zoneId: 1,
      capitalCode: '11002',
      capitalId: 2,
    });

    const campoCapital = dialogo()
      .querySelector('input[formControlName="capital"]')!
      .closest('mat-form-field')!;
    expect(campoCapital.classList.contains('mat-form-field-invalid')).toBe(true);
    expect(campoCapital.querySelector('mat-error')?.textContent?.trim()).toBe(
      'La capital debe ser un municipio de la propia provincia.',
    );
    expect(dialogo().querySelector('.dialogo-provincia__error[role="alert"]')).toBeNull();
    expect(campoDelDialogo('capital').value).toMatch(/11002|Alcalá del Valle/);
    await descartarCambiosDelDialogo();
  });

  it('tras un rechazo del servidor, el foco va al campo que señala y su error se lee asociado a él', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    await aperturaTerminada();
    const [, zona] = await documentos.getAllHarnesses(MatSelectHarness);
    await elegirEn(zona!, 'Levante');
    await guardarEnDialogoConFoco();
    // Mientras envía, el foco espera en el contenedor del diálogo
    await expect.poll(() => document.activeElement?.tagName).toBe(CONTENEDOR_DEL_DIALOGO);
    await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { detail: 'La zona indicada no existe.' },
      400,
    );

    // El foco va al desplegable de la zona: se lee como inválido y remite a su error
    const controlZona = controlDelDialogo('zona');
    await expect.poll(() => document.activeElement).toBe(controlZona);
    const errorZona = controlZona
      .closest('mat-form-field')!
      .querySelector<HTMLElement>('mat-error')!;
    expect(errorZona.textContent?.trim()).toBe('La zona indicada no existe.');
    expect(controlZona.getAttribute('aria-invalid')).toBe('true');
    expect((controlZona.getAttribute('aria-describedby') ?? '').split(' ')).toContain(errorZona.id);

    // La capital, igual: conserva además la nota que la explica. La zona rechazada vuelve a ser válida
    await elegirEn(zona!, 'Andalucía');
    escribirEnDialogo('capital', '11002');
    await guardarEnDialogo();
    await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { detail: 'La capital debe ser un municipio de la propia provincia.' },
      400,
    );
    const capital = campoDelDialogo('capital');
    await expect.poll(() => document.activeElement).toBe(capital);
    const errorCapital = capital
      .closest('mat-form-field')!
      .querySelector<HTMLElement>('mat-error')!;
    expect(errorCapital.textContent?.trim()).toBe(
      'La capital debe ser un municipio de la propia provincia.',
    );
    expect(capital.getAttribute('aria-invalid')).toBe('true');
    expect((capital.getAttribute('aria-describedby') ?? '').split(' ')).toContain(errorCapital.id);
    expect(capital.getAttribute('aria-describedby')).toContain('dialogo-provincia-nota');
    await descartarCambiosDelDialogo();
  });

  it('si el rechazo no señala un campo, o señala uno que el diálogo no puede corregir, el foco va al aviso', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    await aperturaTerminada();
    escribirEnDialogo('nombre', 'Cádiz renovada');
    await guardarEnDialogoConFoco();

    // Un conflicto que no se refiere a ningún campo
    await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { detail: 'Otro cambio concurrente impidió completar la operación.' },
      409,
    );
    const aviso = avisoDelDialogo();
    expect(aviso?.textContent?.trim()).toBe(
      'Otro cambio concurrente impidió completar la operación.',
    );
    expect(aviso?.getAttribute('role')).toBe('alert');
    await expect.poll(() => document.activeElement).toBe(aviso);

    // El código INE no se puede corregir al editar: su rechazo se explica en el aviso, que recibe el foco
    await guardarEnDialogo();
    await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { detail: 'El código debe ser un texto de 2 dígitos.' },
      400,
    );
    expect(campoDelDialogoOrNull('codigo')).toBeNull();
    expect(avisoDelDialogo()?.textContent?.trim()).toBe(
      'El código debe ser un texto de 2 dígitos.',
    );
    await expect.poll(() => document.activeElement).toBe(avisoDelDialogo());

    // Sin red, igual
    await guardarEnDialogo();
    http
      .expectOne({ method: 'PATCH', url: '/api/provinces/11' })
      .error(new ProgressEvent('error'), { status: 0 });
    await harness.fixture.whenStable();
    await ciclos();
    expect(avisoDelDialogo()?.textContent?.trim()).toBe(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
    await expect.poll(() => document.activeElement).toBe(avisoDelDialogo());

    await descartarCambiosDelDialogo();
  });

  it('en el alta, el foco no sale del diálogo al guardar y tras un rechazo va al código o al aviso', async () => {
    await abrir();
    botonDe(pagina, 'Nueva provincia').click();
    await harness.fixture.whenStable();
    await responder({ method: 'GET', url: '/api/logistic-zones' }, ZONAS);
    await aperturaTerminada();
    escribirEnDialogo('codigo', '11');
    escribirEnDialogo('nombre', 'Repetida');
    const desplegable = await documentos.getHarness(MatSelectHarness);
    await desplegable.open();
    await desplegable.clickOptions({ text: 'Levante' });
    await harness.fixture.whenStable();
    await guardarEnDialogoConFoco();

    // Mientras envía, el foco espera en el contenedor del diálogo
    await expect.poll(() => document.activeElement?.tagName).toBe(CONTENEDOR_DEL_DIALOGO);
    await responder(
      { method: 'POST', url: '/api/provinces' },
      { detail: 'El código indicado ya existe.' },
      409,
    );
    const codigo = campoDelDialogo('codigo');
    await expect.poll(() => document.activeElement).toBe(codigo);
    expect(codigo.getAttribute('aria-invalid')).toBe('true');
    expect(codigo.closest('mat-form-field')!.querySelector('mat-error')?.textContent?.trim()).toBe(
      'Ya hay una provincia con ese código INE.',
    );

    // Un rechazo que nombra la capital, que el alta no pide ni puede corregir: en el aviso, con el foco
    escribirEnDialogo('codigo', '98');
    await guardarEnDialogo();
    await responder(
      { method: 'POST', url: '/api/provinces' },
      { detail: 'La capital debe ser un municipio de la propia provincia.' },
      400,
    );
    expect(dialogo().querySelector('input[formControlName="capital"]')).toBeNull();
    expect(avisoDelDialogo()?.textContent?.trim()).toBe(
      'La capital debe ser un municipio de la propia provincia.',
    );
    await expect.poll(() => document.activeElement).toBe(avisoDelDialogo());

    // Corregido, guarda y cierra
    await guardarEnDialogo();
    await responder(
      { method: 'POST', url: '/api/provinces' },
      provincia('98', 'Repetida', ZONAS[1]!, null, 0),
      201,
    );
    await expect.poll(() => document.querySelector('mat-dialog-container') === null).toBe(true);
    await servirListado(ANDALUCIA, [
      ...PROVINCIAS,
      provincia('98', 'Repetida', ZONAS[1]!, null, 0),
    ]);
    expect(filaPorCodigo(pagina, '98').textContent).toContain('Repetida');
  });

  it('al confirmar un cambio de comunidad, el foco vuelve al diálogo mientras guarda', async () => {
    await abrir();
    await editarEnDialogo('11', MUNICIPIOS_DE_CADIZ);
    await aperturaTerminada();
    const [comunidad] = await documentos.getAllHarnesses(MatSelectHarness);
    await elegirEn(comunidad!, 'Cataluña');
    await guardarEnDialogoConFoco();
    botonDe(dialogoConTitulo('Cambiar de comunidad'), 'Continuar').click();

    // Al cerrarse la confirmación, el foco vuelve a «Guardar», que se deshabilita al enviar:
    // espera en el contenedor del diálogo
    await expect.poll(() => document.activeElement?.tagName).toBe(CONTENEDOR_DEL_DIALOGO);
    await responder(
      { method: 'PATCH', url: '/api/provinces/11' },
      { detail: 'La zona indicada no existe.' },
      400,
    );
    await expect.poll(() => document.activeElement).toBe(controlDelDialogo('zona'));
    await descartarCambiosDelDialogo();
  });

  it('explica un fallo de carga de las opciones, bloquea Guardar y no pide descartar lo que no cambió', async () => {
    await abrir();
    botonDe(filaPorCodigo(pagina, '18'), 'Editar').click();
    await harness.fixture.whenStable();
    await responder(
      { method: 'GET', url: '/api/logistic-zones' },
      { detail: 'No se pudieron cargar las zonas.' },
      500,
    );
    await responder({ method: 'GET', url: '/api/communities' }, [ANDALUCIA, CATALUNA]);
    await responder({ method: 'GET', url: '/api/provinces/18/municipalities' }, []);

    // El fallo se explica en el diálogo y, sin opciones cargadas, no se puede guardar
    expect(dialogo().querySelector('[role="alert"]')?.textContent).toContain(
      'No se pudieron cargar las zonas.',
    );
    expect(botonDe(dialogo(), 'Guardar').disabled).toBe(true);

    // Sin cambios, Cancelar cierra sin pedir confirmación
    botonDe(dialogo(), 'Cancelar').click();
    await expect.poll(() => document.querySelector('mat-dialog-container') === null).toBe(true);
    http.expectNone({ method: 'PATCH', url: '/api/provinces/18' });
  });

  it('reintenta la carga de las opciones y permite guardar cuando vuelve a funcionar', async () => {
    await abrir();
    botonDe(filaPorCodigo(pagina, '18'), 'Editar').click();
    await harness.fixture.whenStable();
    await responder(
      { method: 'GET', url: '/api/logistic-zones' },
      { detail: 'No se pudieron cargar las zonas.' },
      500,
    );
    await responder({ method: 'GET', url: '/api/communities' }, [ANDALUCIA, CATALUNA]);
    await responder({ method: 'GET', url: '/api/provinces/18/municipalities' }, []);
    expect(botonDe(dialogo(), 'Guardar').disabled).toBe(true);

    botonDe(dialogo(), 'Reintentar').click();
    await responder({ method: 'GET', url: '/api/logistic-zones' }, ZONAS);
    await responder({ method: 'GET', url: '/api/communities' }, [ANDALUCIA, CATALUNA]);
    await responder({ method: 'GET', url: '/api/provinces/18/municipalities' }, []);
    expect(dialogo().querySelector('[role="alert"]')).toBeNull();
    expect(botonDe(dialogo(), 'Guardar').disabled).toBe(false);

    escribirEnDialogo('nombre', 'Granada tras reintento');
    await guardarEnDialogo();
    const edicion = await responder(
      { method: 'PATCH', url: '/api/provinces/18' },
      provincia('18', 'Granada tras reintento', ZONAS[1]!, null, 0),
    );
    expect(edicion.request.body).toEqual({
      name: 'Granada tras reintento',
      communityCode: '01',
      zoneId: 2,
    });
    await expect.poll(() => document.querySelector('mat-dialog-container') === null).toBe(true);
    await servirListado(
      ANDALUCIA,
      PROVINCIAS.map((provincia) =>
        provincia.code === '18' ? { ...provincia, name: 'Granada tras reintento' } : provincia,
      ),
    );
    expect(filaPorCodigo(pagina, '18').textContent).toContain('Granada tras reintento');
  });

  it('no ofrece eliminar una provincia con municipios y elimina una vacía solo al confirmar', async () => {
    await abrir();
    const cadiz = filaPorCodigo(pagina, '11');
    // El servidor no permite eliminarla: la acción se ofrece como no disponible
    // y el motivo que calcula se lee en la fila, como descripción del botón
    const eliminarCadiz = botonDe(cadiz, 'Eliminar');
    expect(eliminarCadiz.disabled).toBe(true);
    const motivo = cadiz.querySelector<HTMLElement>('.l-gestion__motivo')!;
    expect(motivo.textContent?.trim()).toBe('No se puede eliminar: tiene 44 municipios.');
    expect(eliminarCadiz.getAttribute('aria-describedby')).toBe(motivo.id);
    expect(document.getElementById(motivo.id)).toBe(motivo);
    expect(pagina.querySelectorAll('.l-gestion__motivo').length).toBe(4);
    eliminarCadiz.click();
    await harness.fixture.whenStable();
    expect(await documentos.hasHarness(MatDialogHarness)).toBe(false);
    expect(await documentos.hasHarness(MatSnackBarHarness)).toBe(false);
    http.expectNone({ method: 'DELETE', url: '/api/provinces/11' });

    // La provincia sin municipios sí se elimina, con su acción disponible y sin motivo
    const granada = filaPorCodigo(pagina, '18');
    expect(botonDe(granada, 'Eliminar').disabled).toBe(false);
    expect(granada.querySelector('.l-gestion__motivo')).toBeNull();
    botonDe(granada, 'Eliminar').click();
    await harness.fixture.whenStable();
    const confirmacion = await documentos.getHarness(MatDialogHarness);
    expect(await confirmacion.getAriaLabel()).toBe('Eliminar provincia');
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    http.expectNone({ method: 'DELETE', url: '/api/provinces/18' });

    // Como ocurre con teclado: «Eliminar» tiene el foco al abrirse la confirmación
    const eliminar = botonDe(filaPorCodigo(pagina, '18'), 'Eliminar');
    eliminar.focus();
    eliminar.click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder({ method: 'DELETE', url: '/api/provinces/18' }, null, 204);
    await servirListado(
      ANDALUCIA,
      PROVINCIAS.filter((provincia) => provincia.code !== '18'),
    );
    expect(codigos(pagina)).not.toContain('18');
    expect(await textoDelUltimoAviso()).toContain('«Granada» se ha eliminado.');
    // La fila eliminada deja el foco en la acción de la que pasa a ocupar su lugar y allí se queda
    await expect
      .poll(() => document.activeElement)
      .toBe(botonDe(filaPorCodigo(pagina, '23'), 'Editar'));
    await harness.fixture.whenStable();
    expect(document.activeElement).toBe(botonDe(filaPorCodigo(pagina, '23'), 'Editar'));
  });

  it('el diálogo de edición abre con el foco en su primer campo, el de la comunidad', async () => {
    const geometria = darGeometria();
    try {
      await abrir();
      await editarEnDialogo('04', []);

      // En la edición hay dos campos marcables: recibe el foco el primero, la comunidad
      await expect.poll(() => document.activeElement?.tagName).toBe('MAT-SELECT');
      expect(document.activeElement?.textContent?.trim()).toBe('Andalucía');
    } finally {
      geometria.mockRestore();
    }
  });

  it('el diálogo de alta abre con el foco en el código INE, su primer campo', async () => {
    const geometria = darGeometria();
    try {
      await abrir();
      botonDe(pagina, 'Nueva provincia').click();
      await responder({ method: 'GET', url: '/api/logistic-zones' }, ZONAS);

      // En el alta la comunidad se hereda y no tiene control: el primer campo es el código
      await expect
        .poll(() => document.activeElement?.getAttribute('formcontrolname'))
        .toBe('codigo');
      // Sin cambios, Cancelar cierra directamente
      botonDe(dialogo(), 'Cancelar').click();
      await expect.poll(() => document.querySelector('mat-dialog-container') === null).toBe(true);
    } finally {
      geometria.mockRestore();
    }
  });

  it('mientras carga no afirma cuántas provincias hay ni marca ninguna ordenación', async () => {
    harness = await RouterTestingHarness.create('/gestion-territorial/01');
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    pagina = harness.routeNativeElement!;

    // La lectura se responde antes de comprobar nada: una petición abierta arrastraría su fallo a las pruebas siguientes
    const duranteLaCarga = {
      recuento: pagina.querySelector('.l-gestion__recuento')?.textContent?.trim(),
      vacio: pagina.querySelector('.c-tabla__vacio')?.textContent?.trim(),
      ordenActiva: pagina.querySelector('th .c-tabla__orden--activo') !== null,
      flechaDeOrden: pagina.querySelector('th .c-tabla__flecha') !== null,
    };
    await servirListado(ANDALUCIA, PROVINCIAS);

    expect(duranteLaCarga.recuento).toBe('');
    expect(duranteLaCarga.vacio).toBe('Cargando…');
    expect(duranteLaCarga.ordenActiva).toBe(false);
    expect(duranteLaCarga.flechaDeOrden).toBe(false);
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('5 provincias');
    expect(pagina.querySelector('th .c-tabla__flecha')).not.toBeNull();
  });

  it('si falla la lectura, avisa sin decir que la comunidad está vacía y reintenta con el foco en el listado', async () => {
    harness = await RouterTestingHarness.create('/gestion-territorial/01');
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    await responder({ method: 'GET', url: '/api/communities/01' }, null, 500);
    await responder(PROVINCIAS_PEDIDAS, null, 500);
    pagina = harness.routeNativeElement!;

    // Solo queda el aviso con el reintento: nada que diga que la comunidad no tiene provincias
    const aviso = pagina.querySelector('[role="alert"]')!;
    expect(aviso.textContent).toContain(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
    expect(pagina.querySelector('tl-tabla')).toBeNull();
    expect(pagina.textContent).not.toContain('Esta comunidad no tiene provincias.');
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('');

    botonDe(aviso, 'Reintentar').focus();
    botonDe(aviso, 'Reintentar').click();
    await harness.fixture.whenStable();
    const duranteElReintento = pagina.querySelector('.c-tabla__vacio')?.textContent?.trim();
    await servirListado(ANDALUCIA, PROVINCIAS);

    expect(duranteElReintento).toBe('Cargando…');
    expect(pagina.querySelector('[role="alert"]')).toBeNull();
    expect(codigos(pagina)).toEqual(['04', '11', '14', '18', '23']);
    // El aviso que tenía el foco desapareció: lo recoge el listado
    await expect.poll(() => document.activeElement).toBe(focoDelListado(pagina));
  });

  it('vuelve a comunidades desde la miga y desde el nombre llega a los municipios', async () => {
    await abrir();
    const migas = pagina.querySelector<HTMLAnchorElement>('tl-migas-pan nav a')!;
    migas.click();
    await responder({ method: 'GET', url: '/api/communities' }, [ANDALUCIA, CATALUNA]);
    expect(TestBed.inject(Router).url).toBe('/gestion-territorial');

    await harness.navigateByUrl('/gestion-territorial/01');
    await servirListado(ANDALUCIA, PROVINCIAS);
    pagina = harness.routeNativeElement!;
    [...pagina.querySelectorAll<HTMLAnchorElement>('tbody a')]
      .find((enlace) => enlace.getAttribute('href') === '/gestion-territorial/01/11')!
      .click();
    // Se abre la provincia y su pantalla pide la cabecera y la primera página
    await responder({ method: 'GET', url: '/api/provinces/11' }, PROVINCIAS[1]);
    await responder({ method: 'GET', url: '/api/communities/01' }, ANDALUCIA);
    await responder(
      (req: HttpRequest<unknown>) => req.method === 'GET' && req.url === '/api/municipalities',
      {
        items: [],
        page: 0,
        size: 10,
        totalElements: 0,
      },
    );
    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/01/11');
  });
});
