import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { firstValueFrom } from 'rxjs';
import { TestBed } from '@angular/core/testing';

import { Comunidad, Municipio, Provincia } from '../../../../api/catalog/catalog.model';
import { DialogoMunicipioService } from './dialogo-municipio-service';

/** Componente anfitrión vacío: el diálogo vive en el overlay del documento. */
@Component({ template: '' })
class AnfitrionPrueba {}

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
  childCount: 4,
  canDelete: false,
  deleteBlockedReason: 'tiene 4 municipios',
};

const ALCALA: Municipio = {
  id: 1,
  code: '11001',
  name: 'Alcalá de los Gazules',
  provinceCode: '11',
  canDelete: true,
  deleteBlockedReason: null,
  sameNameAndCode: false,
  lastCapital: false,
};

function escribir(campo: string, valor: string): void {
  const entrada = document.querySelector<HTMLInputElement>(
    `mat-dialog-container input[formControlName="${campo}"]`,
  )!;
  entrada.value = valor;
  entrada.dispatchEvent(new Event('input'));
}

/** Deja pasar microtareas y macrotareas pendientes sin avanzar el reloj. */
async function ciclos(veces = 2): Promise<void> {
  for (let i = 0; i < veces; i++) {
    await new Promise((resolver) => setTimeout(resolver, 0));
  }
}

/** Espera a que termine la apertura del diálogo: Material lleva entonces el foco a su primer control. */
async function aperturaTerminada(): Promise<void> {
  // En este DOM de pruebas, que no da geometría a los controles, ese foco es el del contenedor;
  // si llegara después del guardado, pisaría el foco que se quiere comprobar
  const contenedor = document.querySelector('mat-dialog-container')!;
  await firstValueFrom(TestBed.inject(MatDialog).getDialogById(contenedor.id)!.afterOpened());
  await ciclos();
}

/** El aviso del diálogo, que recibe el foco cuando el servidor no señala ningún campo. */
function avisoDelDialogo(): HTMLElement | null {
  return document.querySelector<HTMLElement>('mat-dialog-container .dialogo-municipio__error');
}

/** El contenedor del diálogo, en el que el foco espera mientras envía. */
const CONTENEDOR = 'MAT-DIALOG-CONTAINER';

/** El foco está en el campo dado, que se lee como inválido y remite con `aria-describedby` a su error. */
async function focoEnElCampo(campo: string, mensaje: string): Promise<void> {
  const control = document.querySelector<HTMLElement>(
    `mat-dialog-container [formcontrolname="${campo}"]`,
  )!;
  await expect.poll(() => document.activeElement).toBe(control);
  const error = control.closest('mat-form-field')!.querySelector<HTMLElement>('mat-error')!;
  expect(error.textContent?.trim()).toBe(mensaje);
  expect(control.getAttribute('aria-invalid')).toBe('true');
  expect((control.getAttribute('aria-describedby') ?? '').split(' ')).toContain(error.id);
}

describe('Diálogo de municipio', () => {
  let servicio: DialogoMunicipioService;
  let documentos: HarnessLoader;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AnfitrionPrueba);
    servicio = TestBed.inject(DialogoMunicipioService);
    documentos = TestbedHarnessEnvironment.documentRootLoader(fixture);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrir(datos: Parameters<DialogoMunicipioService['open']>[1]): Promise<Municipio | null> {
    return servicio.open(
      { titulo: datos.modo === 'alta' ? 'Nuevo municipio' : 'Editar municipio' },
      datos,
    );
  }

  function cerrado(): Promise<void> {
    return expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
  }

  async function guardar(): Promise<void> {
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
  }

  /** Pulsa «Guardar» con el foco en el botón, como al pulsarlo con teclado o con ratón. */
  async function guardarConFoco(): Promise<void> {
    const guardar = await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }));
    await guardar.focus();
    await guardar.click();
  }

  /** Responde al alta pendiente con un rechazo del servidor de ese estado y detalle. */
  function rechazar(estado: number, detail: string): void {
    http
      .expectOne({ method: 'POST', url: '/api/municipalities' })
      .flush({ detail }, { status: estado, statusText: '' });
  }

  it('en el alta fija la provincia, antepone su prefijo al código y solo pide tres dígitos', async () => {
    const resultado = abrir({ modo: 'alta', comunidad: ANDALUCIA, provincia: CADIZ });
    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getAriaLabel()).toBe('Nuevo municipio');
    expect(await dialogo.getText()).toContain('Provincia: Cádiz · Andalucía');
    // El prefijo va cerrado dentro del campo y se explica al lado
    expect(
      document
        .querySelector('mat-dialog-container .dialogo-municipio__prefijo')
        ?.textContent?.trim(),
    ).toBe('11');
    expect(await dialogo.getText()).toContain('empieza por el de la provincia, 11');
    // La provincia no se elige: no hay desplegable
    expect(document.querySelector('mat-dialog-container mat-select')).toBeNull();

    await guardar();
    expect(await dialogo.getText()).toContain('Indica el código INE del municipio.');
    expect(await dialogo.getText()).toContain('Indica el nombre del municipio.');
    http.expectNone({ method: 'POST', url: '/api/municipalities' });

    escribir('codigo', '99');
    escribir('nombre', 'De prueba');
    await guardar();
    expect(await dialogo.getText()).toContain('El código INE del municipio no es válido.');
    http.expectNone({ method: 'POST', url: '/api/municipalities' });

    escribir('codigo', '001');
    await guardar();
    // Los ceros iniciales cuentan y el prefijo provincial se añade solo
    const alta = http.expectOne({ method: 'POST', url: '/api/municipalities' });
    expect(alta.request.body).toEqual({ code: '11001', name: 'De prueba', provinceCode: '11' });
    alta.flush({ ...ALCALA, name: 'De prueba' });
    await expect(resultado).resolves.toEqual({ ...ALCALA, name: 'De prueba' });
    await cerrado();
  });

  it('explica la regla del código una sola vez, en su nota', async () => {
    const resultado = abrir({ modo: 'alta', comunidad: ANDALUCIA, provincia: CADIZ });
    const dialogo = await documentos.getHarness(MatDialogHarness);
    const texto = (await dialogo.getText()).replace(/\s+/g, ' ');
    // La nota es la única explicación: el prefijo con su candado y el ejemplo del campo la muestran
    expect(texto.match(/tres dígitos propios/g)?.length).toBe(1);
    expect(texto.match(/dígitos/g)?.length).toBe(1);
    expect(texto).toContain(
      'El código INE empieza por el de la provincia, 11, y sigue por tres dígitos propios; los ceros iniciales cuentan.',
    );
    expect(texto).toContain('11');
    // Y es la descripción accesible del campo
    const entrada = document.querySelector('mat-dialog-container input[formControlName="codigo"]')!;
    expect(entrada.getAttribute('aria-describedby')).toContain('dialogo-municipio-nota');
    expect(document.getElementById('dialogo-municipio-nota')?.textContent).toContain(
      'tres dígitos propios',
    );

    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await expect(resultado).resolves.toBeNull();
    await cerrado();
  });

  it('previsualiza el nuevo prefijo y guarda con la identidad y el código originales', async () => {
    const resultado = abrir({
      modo: 'edicion',
      comunidad: ANDALUCIA,
      provincia: CADIZ,
      municipio: ALCALA,
    });
    http.expectOne('/api/provinces').flush([CADIZ, { ...CADIZ, code: '04', name: 'Almería' }]);
    await ciclos();
    const selector = await documentos.getHarness(MatSelectHarness);
    await selector.open();
    await selector.clickOptions({ text: 'Almería (04)' });
    expect(document.querySelector('.dialogo-municipio__nota')?.textContent).toContain('04001');
    await guardar();
    const peticion = http.expectOne({ method: 'PATCH', url: '/api/municipalities/11001?id=1' });
    expect(peticion.request.body).toEqual({ name: ALCALA.name, provinceCode: '04' });
    const trasladado = { ...ALCALA, code: '04001', provinceCode: '04' };
    peticion.flush(trasladado);
    await expect(resultado).resolves.toEqual(trasladado);
    await cerrado();
  });

  it('al renombrar conserva el código y solo envía el nombre', async () => {
    const resultado = abrir({
      modo: 'edicion',
      comunidad: ANDALUCIA,
      provincia: CADIZ,
      municipio: ALCALA,
    });
    http.expectOne('/api/provinces').flush([CADIZ]);
    await ciclos();
    await documentos.getHarness(MatDialogHarness);
    // El código INE no se modifica: no hay campo que parezca editable, sino texto de solo lectura
    expect(
      document.querySelector('mat-dialog-container input[formControlName="codigo"]'),
    ).toBeNull();
    const fijos = document.querySelector('mat-dialog-container .dialogo-municipio__fijo')!;
    expect(fijos.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Provincia actual: Cádiz · Andalucía Código INE: 11001',
    );
    expect(document.querySelector('mat-dialog-container .dialogo-municipio__nota')).not.toBeNull();
    expect(document.querySelector('mat-dialog-container mat-select')).not.toBeNull();

    escribir('nombre', 'Alcalá nueva');
    await guardar();

    const edicion = http.expectOne({ method: 'PATCH', url: '/api/municipalities/11001?id=1' });
    expect(edicion.request.body).toEqual({ name: 'Alcalá nueva' });
    edicion.flush({ ...ALCALA, name: 'Alcalá nueva' });
    await expect(resultado).resolves.toEqual({ ...ALCALA, name: 'Alcalá nueva' });
    await cerrado();
  });

  it('al editar abre con el foco en el nombre, su primer campo que se escribe', async () => {
    // Este DOM de pruebas no da geometría a los controles y, sin ella, CDK los
    // considera invisibles y no los enfoca
    const geometria = vi
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{ width: 10, height: 10 } as DOMRect] as unknown as DOMRectList);

    try {
      const resultado = abrir({
        modo: 'edicion',
        comunidad: ANDALUCIA,
        provincia: CADIZ,
        municipio: ALCALA,
      });
      http.expectOne('/api/provinces').flush([CADIZ]);
      await ciclos();
      await documentos.getHarness(MatDialogHarness);

      await expect
        .poll(() => document.activeElement?.getAttribute('formcontrolname'))
        .toBe('nombre');

      await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
      await expect(resultado).resolves.toBeNull();
      await cerrado();
    } finally {
      geometria.mockRestore();
    }
  });

  it('lee junto a su campo el rechazo del servidor que lo señala, con lo escrito intacto', async () => {
    const resultado = abrir({ modo: 'alta', comunidad: ANDALUCIA, provincia: CADIZ });
    await documentos.getHarness(MatDialogHarness);
    escribir('codigo', '001');
    escribir('nombre', 'Repetido');

    await guardar();
    http
      .expectOne({ method: 'POST', url: '/api/municipalities' })
      .flush({ detail: 'El código indicado ya existe.' }, { status: 409, statusText: 'Conflict' });
    await ciclos();

    const codigo = document.querySelector<HTMLInputElement>(
      'mat-dialog-container input[formControlName="codigo"]',
    )!;
    expect(codigo.closest('mat-form-field')?.querySelector('mat-error')?.textContent?.trim()).toBe(
      'Ya hay un municipio con ese código INE.',
    );
    // El rechazo identifica el campo: no se repite en el aviso del diálogo
    expect(document.querySelector('mat-dialog-container .dialogo-municipio__error')).toBeNull();
    expect(codigo.value).toBe('001');
    expect(
      document.querySelector<HTMLInputElement>(
        'mat-dialog-container input[formControlName="nombre"]',
      )!.value,
    ).toBe('Repetido');

    // Un conflicto que no es del código no señala ningún campo: va al aviso del diálogo
    escribir('codigo', '002');
    await guardar();
    http
      .expectOne({ method: 'POST', url: '/api/municipalities' })
      .flush(
        { detail: 'Otro cambio concurrente impidió completar la operación.' },
        { status: 409, statusText: 'Conflict' },
      );
    await ciclos();
    expect(codigo.closest('mat-form-field')?.querySelector('mat-error')).toBeNull();
    expect(
      document.querySelector('mat-dialog-container .dialogo-municipio__error')?.textContent?.trim(),
    ).toBe('Otro cambio concurrente impidió completar la operación.');

    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Descartar' }))).click();
    await expect(resultado).resolves.toBeNull();
    await cerrado();
  });

  it('conserva el formulario y explica el duplicado junto al código', async () => {
    const resultado = abrir({ modo: 'alta', comunidad: ANDALUCIA, provincia: CADIZ });
    await documentos.getHarness(MatDialogHarness);
    escribir('codigo', '001');
    escribir('nombre', 'Repetido');
    await guardar();
    http
      .expectOne({ method: 'POST', url: '/api/municipalities' })
      .flush({ detail: 'El código indicado ya existe.' }, { status: 409, statusText: 'Conflict' });
    await ciclos();

    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getText()).toContain('Ya hay un municipio con ese código INE.');
    expect(document.querySelector('mat-dialog-container .dialogo-municipio__error')).toBeNull();
    expect(
      document.querySelector<HTMLInputElement>(
        'mat-dialog-container input[formControlName="nombre"]',
      )!.value,
    ).toBe('Repetido');

    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Descartar' }))).click();
    await expect(resultado).resolves.toBeNull();
    await cerrado();
  });

  it('no guarda sin pulsar Guardar y pide confirmación antes de perder lo escrito', async () => {
    const resultado = abrir({ modo: 'alta', comunidad: ANDALUCIA, provincia: CADIZ });
    await documentos.getHarness(MatDialogHarness);
    escribir('codigo', '002');
    escribir('nombre', 'Sin guardar');
    await ciclos();
    http.expectNone({ method: 'POST', url: '/api/municipalities' });

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }));
    await expect
      .poll(async () => (await documentos.getAllHarnesses(MatDialogHarness)).length)
      .toBe(2);

    // Descarta: se cierra todo sin haber enviado nada
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Descartar' }))).click();
    await expect(resultado).resolves.toBeNull();
    await cerrado();
    http.expectNone({ method: 'POST', url: '/api/municipalities' });
  });

  it('al pulsar Guardar el foco no sale del diálogo mientras envía y, tras un rechazo, va al campo con su error', async () => {
    const resultado = abrir({ modo: 'alta', comunidad: ANDALUCIA, provincia: CADIZ });
    await documentos.getHarness(MatDialogHarness);
    await aperturaTerminada();
    // Un código que ya existe: el servidor lo rechaza y señala el campo
    escribir('codigo', '001');
    escribir('nombre', 'Repetido');

    // «Guardar» tiene el foco al pulsarlo y se deshabilita al enviar: el foco pasa al contenedor
    await guardarConFoco();
    expect(
      await (
        await documentos.getHarness(MatButtonHarness.with({ text: 'Guardando…' }))
      ).isDisabled(),
    ).toBe(true);
    await expect.poll(() => document.activeElement?.tagName).toBe(CONTENEDOR);

    rechazar(409, 'El código indicado ya existe.');
    await ciclos();
    await focoEnElCampo('codigo', 'Ya hay un municipio con ese código INE.');
    // El código conserva, además, la nota que explica su regla
    expect(
      (
        document
          .querySelector('mat-dialog-container [formcontrolname="codigo"]')!
          .getAttribute('aria-describedby') ?? ''
      ).split(' '),
    ).toContain('dialogo-municipio-nota');
    expect(avisoDelDialogo()).toBeNull();

    // Corregido, guarda y cierra
    escribir('codigo', '002');
    await guardar();
    http
      .expectOne({ method: 'POST', url: '/api/municipalities' })
      .flush({ ...ALCALA, code: '11002', name: 'Repetido' }, { status: 201, statusText: '' });
    await expect(resultado).resolves.toEqual({ ...ALCALA, code: '11002', name: 'Repetido' });
    await cerrado();
  });

  it('si el rechazo no señala un campo, o falla la red, el foco va al aviso del diálogo', async () => {
    const resultado = abrir({ modo: 'alta', comunidad: ANDALUCIA, provincia: CADIZ });
    await documentos.getHarness(MatDialogHarness);
    await aperturaTerminada();
    escribir('codigo', '002');
    escribir('nombre', 'Sin guardar');
    await guardarConFoco();

    rechazar(409, 'Otro cambio concurrente impidió completar la operación.');
    await ciclos();
    const aviso = avisoDelDialogo();
    expect(aviso?.textContent?.trim()).toBe(
      'Otro cambio concurrente impidió completar la operación.',
    );
    expect(aviso?.getAttribute('role')).toBe('alert');
    await expect.poll(() => document.activeElement).toBe(aviso);

    // Sin red: se explica en el aviso, que vuelve a recibir el foco
    await guardar();
    http
      .expectOne({ method: 'POST', url: '/api/municipalities' })
      .error(new ProgressEvent('error'), { status: 0 });
    await ciclos();
    expect(avisoDelDialogo()?.textContent?.trim()).toBe(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
    await expect.poll(() => document.activeElement).toBe(avisoDelDialogo());

    // Había cambios: antes de descartarlos pide confirmación
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Descartar' }))).click();
    await expect(resultado).resolves.toBeNull();
    await cerrado();
  });

  it('al editar, un rechazo del nombre lleva el foco al nombre y uno del código, que no se puede corregir, al aviso', async () => {
    const resultado = abrir({
      modo: 'edicion',
      comunidad: ANDALUCIA,
      provincia: CADIZ,
      municipio: ALCALA,
    });
    http.expectOne('/api/provinces').flush([CADIZ]);
    await ciclos();
    await documentos.getHarness(MatDialogHarness);
    await aperturaTerminada();
    escribir('nombre', '   ');
    await guardarConFoco();
    http
      .expectOne({ method: 'PATCH', url: '/api/municipalities/11001?id=1' })
      .flush(
        { detail: 'El nombre es obligatorio y admite como máximo 200 caracteres.' },
        { status: 400, statusText: '' },
      );
    await ciclos();
    await focoEnElCampo('nombre', 'El nombre es obligatorio y admite como máximo 200 caracteres.');

    // El código INE no se puede corregir al editar: su rechazo se explica en el aviso, que
    // recibe el foco
    escribir('nombre', 'Alcalá nueva');
    await guardar();
    http
      .expectOne({ method: 'PATCH', url: '/api/municipalities/11001?id=1' })
      .flush(
        { detail: 'El código del municipio debe empezar por el de su provincia existente.' },
        { status: 400, statusText: '' },
      );
    await ciclos();
    expect(avisoDelDialogo()?.textContent?.trim()).toBe(
      'El código del municipio debe empezar por el de su provincia existente.',
    );
    await expect.poll(() => document.activeElement).toBe(avisoDelDialogo());

    // Corregido, guarda y cierra
    await guardar();
    http
      .expectOne({ method: 'PATCH', url: '/api/municipalities/11001?id=1' })
      .flush({ ...ALCALA, name: 'Alcalá nueva' });
    await expect(resultado).resolves.toEqual({ ...ALCALA, name: 'Alcalá nueva' });
    await cerrado();
  });
});
