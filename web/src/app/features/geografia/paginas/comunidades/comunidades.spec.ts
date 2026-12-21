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
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { Component } from '@angular/core';
import { Router, Routes, TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Comunidad } from '../../../../api/catalog/catalog.model';
import { TituloDocumento } from '../../../../core/titulo-documento/titulo-documento';

@Component({ template: '<p>inicio</p>' })
class InicioFalsa {}

function comunidad(code: string, name: string, childCount: number): Comunidad {
  return {
    code,
    name,
    childCount,
    canDelete: childCount === 0,
    deleteBlockedReason: childCount === 0 ? null : `tiene ${childCount} provincias`,
  };
}

const COMUNIDADES: Comunidad[] = [
  comunidad('01', 'Andalucía', 8),
  comunidad('02', 'Aragón', 3),
  comunidad('09', 'Cataluña', 4),
  comunidad('16', 'País Vasco', 3),
  comunidad('97', 'Comunidad de prueba', 0),
];

/** Secciones de la barra lateral del panel que todavía no tienen pantalla. */
const SECCIONES_SIN_PANTALLA = [
  'Pedidos',
  'Expediciones',
  'Clientes',
  'Trabajadores',
  'Tarifas',
  'Tramos',
  'Facturas Recibidas',
  'Cuentas',
  'Mi usuario',
] as const;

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

function escribir(entrada: Element, valor: string): void {
  (entrada as HTMLInputElement).value = valor;
  entrada.dispatchEvent(new Event('input', { bubbles: true }));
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
    loadComponent: () => import('./comunidades').then((modulo) => modulo.Comunidades),
  },
  {
    path: 'gestion-territorial/:codigoComunidad',
    title: 'Provincias',
    loadComponent: () => import('../provincias/provincias').then((modulo) => modulo.Provincias),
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

describe('Comunidades autónomas del panel de trabajador', () => {
  let harness: RouterTestingHarness;
  let pagina: Element;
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

  async function abrir(
    url = '/gestion-territorial',
    listado: Comunidad[] = COMUNIDADES,
  ): Promise<void> {
    const navegando = RouterTestingHarness.create(url);
    harness = await navegando;
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    await responder({ method: 'GET', url: '/api/communities' }, listado);
    pagina = harness.routeNativeElement!;
  }

  async function textoDelUltimoAviso(): Promise<string> {
    const avisos = await documentos.getAllHarnesses(MatSnackBarHarness);
    return (await avisos[avisos.length - 1]!.host()).text();
  }

  async function cerrarAvisos(): Promise<void> {
    TestBed.inject(MatSnackBar).dismiss();
  }

  beforeEach(async () => {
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
    await cerrarAvisos();
    http.verify();
  });

  it('muestra «Gestión territorial» como sección activa y el listado real del catálogo', async () => {
    await abrir();

    const activa = pagina.querySelector('.panel-trabajador__enlace--activo');
    expect(activa?.textContent?.trim()).toBe('Gestión territorial');
    expect(activa?.getAttribute('aria-current')).toBe('page');
    expect(activa?.getAttribute('href')).toBe('/gestion-territorial');
    const secciones = [
      ...pagina.querySelectorAll('.panel-trabajador__nav a, .panel-trabajador__nav button'),
    ].map((elemento) => elemento.textContent?.trim());
    expect(secciones).toEqual([
      'Pedidos',
      'Expediciones',
      'Clientes',
      'Trabajadores',
      'Tarifas',
      'Tramos',
      'Gestión territorial',
      'Facturas Recibidas',
      'Cuentas',
      'Mi usuario',
    ]);
    // La pantalla tiene un único título principal, que nombra también la pestaña
    expect(pagina.querySelectorAll('h1').length).toBe(1);
    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Comunidades autónomas');
    expect(document.title).toBe('Comunidades autónomas · Transportes Levante');
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('5 comunidades');
    expect(codigos(pagina)).toEqual(['01', '02', '09', '16', '97']);
    const primera = filaPorCodigo(pagina, '01');
    expect(primera.textContent).toContain('Andalucía');
    expect(primera.textContent).toContain('8');
    // Las comunidades se consultan completas: sin paginador
    expect(pagina.querySelector('mat-paginator')).toBeNull();
    // El resto de la pantalla sigue siendo el marco del panel
    expect(pagina.querySelector('.panel-trabajador__usuario-nombre')?.textContent?.trim()).toBe(
      'Carmen Sanchis Ferrer',
    );
  });

  it('ofrece un enlace de salto como primer foco, que lleva al contenido principal', async () => {
    await abrir();

    const primeros = [...pagina.querySelectorAll<HTMLElement>('a[href], button')];
    expect(primeros[0]?.classList.contains('panel-trabajador__salto')).toBe(true);
    expect(primeros[0]?.textContent?.trim()).toBe('Saltar al contenido');
    expect(primeros[0]?.getAttribute('href')).toBe('#contenido-principal');

    // El destino es el contenido principal de la página, el único, y contiene el listado
    const destino = pagina.querySelector('#contenido-principal');
    expect(destino?.tagName).toBe('MAIN');
    expect(destino?.getAttribute('tabindex')).toBe('-1');
    expect(pagina.querySelectorAll('main').length).toBe(1);
    expect(destino?.contains(pagina.querySelector('tl-tabla'))).toBe(true);
  });

  it('mientras carga no afirma cuántas comunidades hay ni marca ninguna ordenación', async () => {
    harness = await RouterTestingHarness.create('/gestion-territorial');
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    pagina = harness.routeNativeElement!;

    // La lectura se responde antes de comprobar nada: una petición abierta arrastraría su fallo a las pruebas siguientes
    const duranteLaCarga = {
      recuento: pagina.querySelector('.l-gestion__recuento')?.textContent?.trim(),
      vacio: pagina.querySelector('.c-tabla__vacio')?.textContent?.trim(),
      rolDelVacio: pagina.querySelector('.c-tabla__vacio')?.getAttribute('role'),
      ordenActiva: pagina.querySelector('th .c-tabla__orden--activo') !== null,
      flechaDeOrden: pagina.querySelector('th .c-tabla__orden svg') !== null,
      ordenAria: [...pagina.querySelectorAll('th[aria-sort]')].map((th) =>
        th.getAttribute('aria-sort'),
      ),
    };
    await responder({ method: 'GET', url: '/api/communities' }, COMUNIDADES);

    expect(duranteLaCarga.recuento).toBe('');
    expect(duranteLaCarga.vacio).toBe('Cargando…');
    expect(duranteLaCarga.rolDelVacio).toBe('status');
    expect(duranteLaCarga.ordenActiva).toBe(false);
    expect(duranteLaCarga.flechaDeOrden).toBe(false);
    expect(duranteLaCarga.ordenAria).toEqual(['none', 'none', 'none']);

    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('5 comunidades');
    expect(pagina.querySelector('th .c-tabla__orden--activo')).not.toBeNull();
    expect(pagina.querySelector('th .c-tabla__orden svg')).not.toBeNull();
    expect(pagina.querySelectorAll('th')[0]!.getAttribute('aria-sort')).toBe('ascending');
  });

  it('dice que el catálogo está vacío solo cuando de verdad lo está', async () => {
    await abrir('/gestion-territorial', []);

    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('0 comunidades');
    expect(pagina.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe(
      'El catálogo no tiene comunidades.',
    );
    expect(pagina.querySelector('[role="alert"]')).toBeNull();
    // Leído y vacío: la ordenación pedida sigue marcada, porque sigue vigente
    expect(pagina.querySelector('th .c-tabla__orden svg')).not.toBeNull();
    expect(pagina.querySelectorAll('th')[0]!.getAttribute('aria-sort')).toBe('ascending');
  });

  it('solo el nombre es un enlace, lleva a sus provincias y las ayudas del código INE se explican', async () => {
    await abrir();

    const enlaces = [...pagina.querySelectorAll<HTMLAnchorElement>('tbody a')];
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual([
      '/gestion-territorial/01',
      '/gestion-territorial/02',
      '/gestion-territorial/09',
      '/gestion-territorial/16',
      '/gestion-territorial/97',
    ]);
    expect(enlaces.map((enlace) => enlace.textContent?.trim())).toEqual(
      COMUNIDADES.map((comunidad) => comunidad.name),
    );
    // Solo hay un enlace por fila: ni el código ni el recuento enlazan
    expect(pagina.querySelectorAll('tbody tr')[0]!.querySelectorAll('a').length).toBe(1);

    const ayuda = pagina.querySelector<HTMLButtonElement>('th button.c-tabla__ayuda')!;
    expect(ayuda.getAttribute('aria-label')).toBe('Ayuda sobre Código INE');
    expect(pagina.querySelector('.c-tabla__explicacion')).toBeNull();
    ayuda.click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector('.c-tabla__explicacion')?.textContent).toContain(
      'Código oficial de dos dígitos que identifica la comunidad autónoma.',
    );

    // La miga de la raíz no enlaza y la pantalla no lleva más
    const migas = pagina.querySelector('tl-migas-pan nav')!;
    expect(migas.getAttribute('aria-label')).toBe('Gestión territorial');
    expect(migas.querySelectorAll('a').length).toBe(0);

    // El nombre navega al siguiente nivel, que pide la comunidad y sus provincias
    enlaces[0]!.click();
    await harness.fixture.whenStable();
    await responder({ method: 'GET', url: '/api/communities/01' }, COMUNIDADES[0]);
    await responder(
      (req: HttpRequest<unknown>) => req.method === 'GET' && req.url === '/api/provinces',
      [],
    );
    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/01');
  });

  it('busca y ordena en la propia página, sin volver a consultar', async () => {
    await abrir();

    escribir(pagina.querySelector('input[type="search"]')!, 'ARAGO');
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['02']);
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe(
      '1 de 5 comunidades',
    );

    escribir(pagina.querySelector('input[type="search"]')!, '99');
    await harness.fixture.whenStable();
    expect(textoDelVacio(pagina)).toBe(
      'No hay comunidades que coincidan con la búsqueda. Borrar búsqueda',
    );
    // El vacío de una búsqueda ofrece borrarla: vuelven todas las filas y el foco, al buscador
    botonDe(pagina, 'Borrar búsqueda').click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('');
    expect(codigos(pagina)).toEqual(['01', '02', '09', '16', '97']);
    expect(botonDe(pagina, 'Borrar búsqueda')).toBeUndefined();
    expect(document.activeElement).toBe(pagina.querySelector('input[type="search"]'));

    botonDe(pagina.querySelector('th')!.parentElement!, 'Comunidad autónoma').click();
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['01', '02', '09', '97', '16']);
    expect(pagina.querySelectorAll('th')[1]!.getAttribute('aria-sort')).toBe('ascending');
    botonDe(pagina.querySelector('th')!.parentElement!, 'Comunidad autónoma').click();
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['16', '97', '09', '02', '01']);
    expect(pagina.querySelectorAll('th')[1]!.getAttribute('aria-sort')).toBe('descending');

    // Ordenar por el recuento desempata por el código, en sentido ascendente
    botonDe(pagina.querySelector('th')!.parentElement!, 'Provincias').click();
    await harness.fixture.whenStable();
    expect(codigos(pagina)).toEqual(['97', '02', '16', '09', '01']);
    http.verify();
  });

  it('conserva la búsqueda y la ordenación al salir, volver y recargar', async () => {
    await abrir();
    escribir(pagina.querySelector('input[type="search"]')!, 'ar');
    botonDe(pagina.querySelector('thead')!, 'Comunidad autónoma').click();
    await harness.fixture.whenStable();
    botonDe(pagina.querySelector('thead')!, 'Comunidad autónoma').click();
    await harness.fixture.whenStable();

    // Salir a otra sección y volver: el estado del listado es el mismo
    await harness.navigateByUrl('/');
    await harness.navigateByUrl('/gestion-territorial');
    await responder({ method: 'GET', url: '/api/communities' }, COMUNIDADES);
    pagina = harness.routeNativeElement!;
    expect(pagina.querySelector<HTMLInputElement>('input[type="search"]')!.value).toBe('ar');
    expect(pagina.querySelectorAll('th')[1]!.getAttribute('aria-sort')).toBe('descending');
    expect(codigos(pagina)).toEqual(['02']);
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe(
      '1 de 5 comunidades',
    );
    // Lo conservado es solo el estado de visualización, por listado
    expect(JSON.parse(sessionStorage.getItem('gestion-territorial:comunidades')!)).toEqual({
      busqueda: 'ar',
      pagina: 1,
      tamanoPagina: 10,
      orden: 'name',
      direccion: 'desc',
    });
    http.verify();
  });

  it('crea una comunidad desde el diálogo y actualiza el listado', async () => {
    await abrir();
    botonDe(pagina, 'Nueva comunidad').click();
    await harness.fixture.whenStable();
    expect(await (await documentos.getHarness(MatDialogHarness)).getAriaLabel()).toBe(
      'Nueva comunidad',
    );
    escribirEnDialogo('codigo', '98');
    escribirEnDialogo('nombre', 'Nueva');
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
    await responder({ method: 'POST', url: '/api/communities' }, comunidad('98', 'Nueva', 0), 201);
    // Tras guardar se vuelve a leer el catálogo, conservando el estado del listado
    await responder({ method: 'GET', url: '/api/communities' }, [
      ...COMUNIDADES,
      comunidad('98', 'Nueva', 0),
    ]);
    expect(codigos(pagina)).toContain('98');
    expect(await textoDelUltimoAviso()).toContain('«Nueva» se ha creado.');
  });

  it('edita el nombre de una comunidad desde el diálogo', async () => {
    await abrir();
    botonDe(filaPorCodigo(pagina, '97'), 'Editar').click();
    await harness.fixture.whenStable();
    expect(await (await documentos.getHarness(MatDialogHarness)).getAriaLabel()).toBe(
      'Editar comunidad',
    );
    escribirEnDialogo('nombre', 'Renombrada');
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
    await responder(
      { method: 'PATCH', url: '/api/communities/97' },
      comunidad('97', 'Renombrada', 0),
    );
    await responder(
      { method: 'GET', url: '/api/communities' },
      COMUNIDADES.map((comunidad) =>
        comunidad.code === '97' ? { ...comunidad, name: 'Renombrada' } : comunidad,
      ),
    );
    expect(filaPorCodigo(pagina, '97').textContent).toContain('Renombrada');
    expect(await textoDelUltimoAviso()).toContain('«Renombrada» se ha actualizado.');
  });

  it('no ofrece eliminar una comunidad con provincias y explica el motivo en la fila', async () => {
    await abrir();
    const fila = filaPorCodigo(pagina, '01');
    const eliminar = botonDe(fila, 'Eliminar');
    // El servidor no permite eliminarla: la acción se ofrece como no disponible
    expect(eliminar.disabled).toBe(true);
    // …y el motivo que calcula se lee en la fila, antes de pulsarlo, y describe al botón
    const motivo = fila.querySelector<HTMLElement>('.l-gestion__motivo')!;
    expect(motivo.textContent?.trim()).toBe('No se puede eliminar: tiene 8 provincias.');
    expect(eliminar.getAttribute('aria-describedby')).toBe(motivo.id);
    expect(document.getElementById(motivo.id)).toBe(motivo);
    // Las demás filas con provincias, igual; la que no tiene, con la acción disponible y sin motivo
    expect(botonDe(filaPorCodigo(pagina, '02'), 'Eliminar').disabled).toBe(true);
    expect(filaPorCodigo(pagina, '02').querySelector('.l-gestion__motivo')?.textContent).toContain(
      'tiene 3 provincias',
    );
    const libre = filaPorCodigo(pagina, '97');
    expect(botonDe(libre, 'Eliminar').disabled).toBe(false);
    expect(botonDe(libre, 'Editar').disabled).toBe(false);
    expect(libre.querySelector('.l-gestion__motivo')).toBeNull();
    expect(botonDe(libre, 'Eliminar').getAttribute('aria-describedby')).toBeNull();
    // Cada fila que no se puede eliminar lleva su motivo, y solo esas
    expect(pagina.querySelectorAll('.l-gestion__motivo').length).toBe(4);

    // Pulsar donde no está disponible no abre diálogo, no avisa y no pide nada al servidor:
    // el aviso temporal se reserva para cuando el servidor rechaza una baja que parecía posible
    eliminar.click();
    await harness.fixture.whenStable();
    expect(await documentos.hasHarness(MatDialogHarness)).toBe(false);
    expect(await documentos.hasHarness(MatSnackBarHarness)).toBe(false);
    http.expectNone({ method: 'DELETE', url: '/api/communities/01' });
    expect(codigos(pagina)).toContain('01');
  });

  it('si el servidor rechaza una baja que parecía posible, lo avisa y vuelve a leer el listado', async () => {
    // La fila se leyó sin provincias; otra persona creó una antes de confirmar la baja
    await abrir();
    botonDe(filaPorCodigo(pagina, '97'), 'Eliminar').click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder(
      { method: 'DELETE', url: '/api/communities/97' },
      {
        detail: 'La comunidad no se puede eliminar: tiene 1 provincia.',
      },
      409,
    );
    // La nueva lectura ya explica la fila como las demás
    await responder({ method: 'GET', url: '/api/communities' }, [
      ...COMUNIDADES.slice(0, 4),
      comunidad('97', 'Comunidad de prueba', 1),
    ]);

    expect(await textoDelUltimoAviso()).toContain(
      'Error. La comunidad no se puede eliminar: tiene 1 provincia.',
    );
    expect(codigos(pagina)).toContain('97');
    expect(botonDe(filaPorCodigo(pagina, '97'), 'Eliminar').disabled).toBe(true);
  });

  it('elimina una comunidad sin provincias solo al confirmar', async () => {
    await abrir();
    botonDe(filaPorCodigo(pagina, '97'), 'Eliminar').click();
    await harness.fixture.whenStable();
    const confirmacion = await documentos.getHarness(MatDialogHarness);
    expect(await confirmacion.getAriaLabel()).toBe('Eliminar comunidad');
    expect(await confirmacion.getText()).toContain(
      '¿Seguro que quieres eliminar «Comunidad de prueba»?',
    );
    expect(await confirmacion.getText()).toContain('Esta acción no se puede deshacer.');
    // La confirmación es destructiva: aceptar se distingue del azul de «Guardar» y lo irreversible se lee con peso
    const aceptar = document.querySelector('mat-dialog-container .confirmacion__aceptar')!;
    expect(aceptar.textContent?.trim()).toBe('Eliminar');
    expect(aceptar.classList.contains('confirmacion__aceptar--peligroso')).toBe(true);
    expect(
      document
        .querySelector('mat-dialog-container .confirmacion__detalle')
        ?.classList.contains('confirmacion__detalle--peligroso'),
    ).toBe(true);
    const cancelar = document.querySelector('mat-dialog-container .confirmacion__acciones button')!;
    expect(cancelar.textContent?.trim()).toBe('Cancelar');
    expect(cancelar.classList.contains('confirmacion__aceptar--peligroso')).toBe(false);

    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    http.expectNone({ method: 'DELETE', url: '/api/communities/97' });
    expect(codigos(pagina)).toContain('97');

    // Como ocurre con teclado: «Eliminar» tiene el foco al abrirse la confirmación
    const eliminar = botonDe(filaPorCodigo(pagina, '97'), 'Eliminar');
    eliminar.focus();
    eliminar.click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder({ method: 'DELETE', url: '/api/communities/97' }, null, 204);
    await responder({ method: 'GET', url: '/api/communities' }, COMUNIDADES.slice(0, 4));
    expect(codigos(pagina)).not.toContain('97');
    expect(await textoDelUltimoAviso()).toContain('«Comunidad de prueba» se ha eliminado.');
    // La fila eliminada era la última: el foco pasa a la acción de la anterior y allí se queda
    await expect
      .poll(() => document.activeElement)
      .toBe(botonDe(filaPorCodigo(pagina, '16'), 'Editar'));
    await harness.fixture.whenStable();
    expect(document.activeElement).toBe(botonDe(filaPorCodigo(pagina, '16'), 'Editar'));
  });

  it('tras eliminar una fila, el foco pasa a la acción de la fila que ocupa su lugar', async () => {
    const otra = comunidad('98', 'Otra de prueba', 0);
    await abrir('/gestion-territorial', [...COMUNIDADES, otra]);
    botonDe(filaPorCodigo(pagina, '97'), 'Eliminar').click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder({ method: 'DELETE', url: '/api/communities/97' }, null, 204);
    await responder({ method: 'GET', url: '/api/communities' }, [...COMUNIDADES.slice(0, 4), otra]);

    expect(codigos(pagina)).toEqual(['01', '02', '09', '16', '98']);
    expect(await textoDelUltimoAviso()).toContain('«Comunidad de prueba» se ha eliminado.');
    // La fila que ocupa su lugar sí se puede eliminar: sus dos acciones están disponibles
    // y el foco va a la primera, «Editar»
    expect(botonDe(filaPorCodigo(pagina, '98'), 'Eliminar').disabled).toBe(false);
    await expect
      .poll(() => document.activeElement)
      .toBe(botonDe(filaPorCodigo(pagina, '98'), 'Editar'));
  });

  it('tras eliminar una fila, el foco pasa a «Editar» aunque la que ocupa su lugar no se pueda eliminar', async () => {
    // «Comunidad de prueba» va seguida de una comunidad con provincias, que el servidor no deja eliminar
    const conProvincias = comunidad('98', 'Con provincias', 2);
    await abrir('/gestion-territorial', [...COMUNIDADES, conProvincias]);
    const eliminar = botonDe(filaPorCodigo(pagina, '97'), 'Eliminar');
    eliminar.focus();
    eliminar.click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder({ method: 'DELETE', url: '/api/communities/97' }, null, 204);
    await responder({ method: 'GET', url: '/api/communities' }, [
      ...COMUNIDADES.slice(0, 4),
      conProvincias,
    ]);

    // Su lugar lo ocupa la siguiente, cuyo «Eliminar» está deshabilitado: no recibe el foco,
    // y este pasa a la acción disponible de esa fila
    expect(codigos(pagina)).toEqual(['01', '02', '09', '16', '98']);
    expect(botonDe(filaPorCodigo(pagina, '98'), 'Eliminar').disabled).toBe(true);
    await expect
      .poll(() => document.activeElement)
      .toBe(botonDe(filaPorCodigo(pagina, '98'), 'Editar'));
    await harness.fixture.whenStable();
    expect(document.activeElement).toBe(botonDe(filaPorCodigo(pagina, '98'), 'Editar'));
  });

  it('tras eliminar la única fila, el foco pasa al botón de alta', async () => {
    await abrir('/gestion-territorial', [COMUNIDADES[4]!]);
    botonDe(filaPorCodigo(pagina, '97'), 'Eliminar').click();
    await harness.fixture.whenStable();
    await (
      await (
        await documentos.getHarness(MatDialogHarness)
      ).getHarness(MatButtonHarness.with({ text: 'Eliminar' }))
    ).click();
    await responder({ method: 'DELETE', url: '/api/communities/97' }, null, 204);
    await responder({ method: 'GET', url: '/api/communities' }, []);

    expect(codigos(pagina)).toEqual([]);
    await expect.poll(() => document.activeElement).toBe(botonDe(pagina, 'Nueva comunidad'));
  });

  it('explica en un diálogo las secciones sin pantalla y «Salir» sin sesión', async () => {
    await abrir();

    for (const seccion of SECCIONES_SIN_PANTALLA) {
      botonDe(pagina, seccion).click();
      const dialogo = await documentos.getHarness(MatDialogHarness);
      expect(await dialogo.getAriaLabel()).toBe(`«${seccion}» está en construcción`);
      await dialogo.close();
      await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    }
    expect(TestBed.inject(Router).url).toBe('/gestion-territorial');

    // El aviso abre con el foco en su único botón, no en la cruz ni en el contenedor
    const geometria = darGeometria();
    try {
      botonDe(pagina, 'Pedidos').click();
      await documentos.getHarness(MatDialogHarness);
      await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Entendido');
      await documentos.getHarness(MatDialogHarness).then((dialogo) => dialogo.close());
      await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    } finally {
      geometria.mockRestore();
    }

    pagina.querySelector<HTMLButtonElement>('.panel-trabajador__salir')!.click();
    const salida = await documentos.getHarness(MatDialogHarness);
    expect(await salida.getAriaLabel()).toBe('Salir no está disponible');
    expect(await salida.getText()).toContain('No hay ninguna sesión iniciada');
    await salida.close();
  });

  it('avisa cuando el listado no se puede cargar y permite reintentar', async () => {
    const navegando = RouterTestingHarness.create('/gestion-territorial');
    harness = await navegando;
    documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    await responder({ method: 'GET', url: '/api/communities' }, null, 500);
    pagina = harness.routeNativeElement!;

    // Solo queda el aviso con el reintento: nada que diga que el catálogo está vacío
    const aviso = pagina.querySelector('[role="alert"]')!;
    expect(aviso.textContent).toContain(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
    expect(pagina.querySelector('tl-tabla')).toBeNull();
    expect(pagina.textContent).not.toContain('El catálogo no tiene comunidades.');
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('');

    botonDe(aviso, 'Reintentar').focus();
    botonDe(aviso, 'Reintentar').click();
    await harness.fixture.whenStable();
    // Mientras reintenta, el listado vuelve para anunciar la carga y el aviso se queda
    const duranteElReintento = {
      vacio: pagina.querySelector('.c-tabla__vacio')?.textContent?.trim(),
      aviso: pagina.querySelector('[role="alert"]') !== null,
    };
    await responder({ method: 'GET', url: '/api/communities' }, COMUNIDADES);

    expect(duranteElReintento.vacio).toBe('Cargando…');
    expect(duranteElReintento.aviso).toBe(true);
    expect(pagina.querySelector('[role="alert"]')).toBeNull();
    expect(codigos(pagina)).toEqual(['01', '02', '09', '16', '97']);
    expect(pagina.querySelector('.l-gestion__recuento')?.textContent?.trim()).toBe('5 comunidades');
    // El aviso que tenía el foco desapareció: lo recoge el listado
    await expect.poll(() => document.activeElement).toBe(focoDelListado(pagina));
  });
});
