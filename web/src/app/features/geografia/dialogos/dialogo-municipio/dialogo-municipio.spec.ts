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
    expect(await dialogo.getText()).toContain('Indica los tres dígitos propios del municipio.');
    expect(await dialogo.getText()).toContain('Indica el nombre del municipio.');
    http.expectNone({ method: 'POST', url: '/api/municipalities' });

    escribir('codigo', '99');
    escribir('nombre', 'De prueba');
    await guardar();
    expect(await dialogo.getText()).toContain(
      'El código INE se termina con tres dígitos; los ceros iniciales cuentan.',
    );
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

  it('al editar no deja cambiar el código ni la provincia, y solo envía el nombre', async () => {
    const resultado = abrir({
      modo: 'edicion',
      comunidad: ANDALUCIA,
      provincia: CADIZ,
      municipio: ALCALA,
    });
    await documentos.getHarness(MatDialogHarness);
    const codigo = document.querySelector<HTMLInputElement>(
      'mat-dialog-container input[formControlName="codigo"]',
    )!;
    expect(codigo.value).toBe('11001');
    expect(codigo.readOnly).toBe(true);
    expect(document.querySelector('mat-dialog-container mat-select')).toBeNull();

    escribir('nombre', 'Alcalá nueva');
    await guardar();

    const edicion = http.expectOne({ method: 'PATCH', url: '/api/municipalities/11001' });
    expect(edicion.request.body).toEqual({ name: 'Alcalá nueva' });
    edicion.flush({ ...ALCALA, name: 'Alcalá nueva' });
    await expect(resultado).resolves.toEqual({ ...ALCALA, name: 'Alcalá nueva' });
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
