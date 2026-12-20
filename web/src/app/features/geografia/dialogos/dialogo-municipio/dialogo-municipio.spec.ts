import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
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
  zoneCenterCode: '14021',
  capitalName: 'Cádiz',
  zoneName: 'Andalucía',
  childCount: 4,
  canDelete: false,
  deleteBlockedReason: 'tiene 4 municipios',
};

const ALCALA: Municipio = {
  code: '11001',
  name: 'Alcalá de los Gazules',
  provinceCode: '11',
  canDelete: true,
  deleteBlockedReason: null,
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

  it('al editar no deja cambiar el código ni la provincia, y solo envía el nombre', async () => {
    const resultado = abrir({
      modo: 'edicion',
      comunidad: ANDALUCIA,
      provincia: CADIZ,
      municipio: ALCALA,
    });
    await documentos.getHarness(MatDialogHarness);
    // El código INE no se modifica: no hay campo que parezca editable, sino texto de solo lectura
    expect(
      document.querySelector('mat-dialog-container input[formControlName="codigo"]'),
    ).toBeNull();
    const fijos = document.querySelector('mat-dialog-container .dialogo-municipio__fijo')!;
    expect(fijos.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'Provincia: Cádiz · Andalucía Código INE: 11001 (no se modifica)',
    );
    // En la edición no hace falta explicar la regla del código
    expect(document.querySelector('mat-dialog-container .dialogo-municipio__nota')).toBeNull();
    expect(document.querySelector('mat-dialog-container mat-select')).toBeNull();

    escribir('nombre', 'Alcalá nueva');
    await guardar();

    const edicion = http.expectOne({ method: 'PATCH', url: '/api/municipalities/11001' });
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
});
