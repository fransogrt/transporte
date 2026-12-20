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
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { Component } from '@angular/core';
import { Router, Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import {
  Comunidad,
  Municipio,
  Provincia,
  ZonaLogistica,
} from '../../../../api/catalog/catalog.model';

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
  { id: 1, name: 'Andalucía', centerCode: '14021' },
  { id: 2, name: 'Levante', centerCode: '46250' },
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
    code: '11001',
    name: 'Alcalá de los Gazules',
    provinceCode: '11',
    canDelete: true,
    deleteBlockedReason: null,
    lastCapital: false,
  },
  {
    code: '11002',
    name: 'Alcalá del Valle',
    provinceCode: '11',
    canDelete: true,
    deleteBlockedReason: null,
    lastCapital: false,
  },
  {
    code: '11012',
    name: 'Cádiz',
    provinceCode: '11',
    canDelete: false,
    deleteBlockedReason: 'es la capital de su provincia',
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
    loadComponent: () => import('../comunidades/comunidades').then((modulo) => modulo.Comunidades),
  },
  {
    path: 'gestion-territorial/:codigoComunidad',
    loadComponent: () => import('./provincias').then((modulo) => modulo.Provincias),
  },
  {
    path: 'gestion-territorial/:codigoComunidad/:codigoProvincia',
    loadComponent: () => import('../municipios/municipios').then((modulo) => modulo.Municipios),
  },
];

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
      providers: [provideRouter(RUTAS), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(async () => {
    TestBed.inject(MatSnackBar).dismiss();
    http.verify();
  });

  it('muestra las provincias de la comunidad con su capital, su zona y las migas navegables', async () => {
    await abrir();

    expect(pagina.querySelector('h2')?.textContent?.trim()).toBe('Provincias de Andalucía');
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
    expect(almeria.textContent).toContain('Andalucía');
    expect(almeria.textContent).toContain('22');
    // Una provincia sin capital lo muestra y sigue pudiendo eliminarse
    const granada = filaPorCodigo(pagina, '18');
    expect(granada.textContent).toContain('—');
    expect(granada.textContent).toContain('Levante');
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
    expect(migas.querySelector('[aria-current="page"]')?.textContent?.trim()).toBe('Andalucía');
    expect(migas.textContent?.trim()).toBe('Gestión territorialAndalucía');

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
    expect(pagina.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe(
      'No hay provincias que coincidan con la búsqueda.',
    );

    buscar(pagina, '');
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
    expect(pagina.querySelector('h2')?.textContent?.trim()).toBe('Provincias de Cataluña');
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
    expect(campoDelDialogo('codigo').readOnly).toBe(true);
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

    expect(dialogo().textContent).toContain('La zona indicada no existe.');
    expect(await zona!.getValueText()).toBe('Levante');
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

  it('no elimina una provincia con municipios y elimina una vacía solo al confirmar', async () => {
    await abrir();
    botonDe(filaPorCodigo(pagina, '11'), 'Eliminar').click();
    await harness.fixture.whenStable();
    expect(await documentos.hasHarness(MatDialogHarness)).toBe(false);
    expect(await textoDelUltimoAviso()).toContain(
      '«Cádiz» no se puede eliminar: tiene 44 municipios.',
    );
    http.expectNone({ method: 'DELETE', url: '/api/provinces/11' });

    botonDe(filaPorCodigo(pagina, '18'), 'Eliminar').click();
    await harness.fixture.whenStable();
    const confirmacion = await documentos.getHarness(MatDialogHarness);
    expect(await confirmacion.getAriaLabel()).toBe('Eliminar provincia');
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    http.expectNone({ method: 'DELETE', url: '/api/provinces/18' });

    botonDe(filaPorCodigo(pagina, '18'), 'Eliminar').click();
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
