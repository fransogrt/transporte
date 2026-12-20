import { Component } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { TestBed } from '@angular/core/testing';

import { Comunidad } from '../../../../api/catalog/catalog.model';
import { DialogoComunidadService } from './dialogo-comunidad-service';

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

const CREADA: Comunidad = {
  code: '97',
  name: 'De prueba',
  childCount: 0,
  canDelete: true,
  deleteBlockedReason: null,
};

type Cierre = 'Cancelar' | 'cruz' | 'escape' | 'fondo';

/** Escribe en un campo del diálogo como lo haría la persona usuaria. */
function escribir(campo: string, valor: string): void {
  const entrada = document.querySelector<HTMLInputElement>(
    `mat-dialog-container input[formControlName="${campo}"]`,
  )!;
  entrada.value = valor;
  entrada.dispatchEvent(new Event('input'));
}

function valorDe(campo: string): string {
  return document.querySelector<HTMLInputElement>(
    `mat-dialog-container input[formControlName="${campo}"]`,
  )!.value;
}

/** Deja pasar microtareas y macrotareas pendientes sin avanzar el reloj. */
async function ciclos(veces = 2): Promise<void> {
  for (let i = 0; i < veces; i++) {
    await new Promise((resolver) => setTimeout(resolver, 0));
  }
}

/** El diálogo abierto cuyo nombre accesible es el dado. */
async function dialogoConTitulo(
  documentos: HarnessLoader,
  titulo: string,
): Promise<MatDialogHarness> {
  for (const dialogo of await documentos.getAllHarnesses(MatDialogHarness)) {
    if ((await dialogo.getAriaLabel()) === titulo) {
      return dialogo;
    }
  }
  throw new Error(`No hay ningún diálogo «${titulo}» abierto`);
}

/** Intenta cerrar el diálogo principal por la vía indicada. */
function intentarCerrar(cierre: Cierre): void {
  if (cierre === 'cruz') {
    document
      .querySelectorAll<HTMLButtonElement>('mat-dialog-container button[aria-label="Cerrar"]')[0]!
      .click();
  } else if (cierre === 'escape') {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }));
  } else if (cierre === 'fondo') {
    const fondos = document.querySelectorAll<HTMLElement>('.cdk-overlay-backdrop');
    fondos[fondos.length - 1]!.click();
  }
}

describe('Diálogo de comunidad', () => {
  let servicio: DialogoComunidadService;
  let documentos: HarnessLoader;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const fixture = TestBed.createComponent(AnfitrionPrueba);
    servicio = TestBed.inject(DialogoComunidadService);
    documentos = TestbedHarnessEnvironment.documentRootLoader(fixture);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  function abrir(datos: Parameters<DialogoComunidadService['open']>[1]): Promise<Comunidad | null> {
    return servicio.open(
      { titulo: datos.modo === 'alta' ? 'Nueva comunidad' : 'Editar comunidad' },
      datos,
    );
  }

  function cerrado(): Promise<void> {
    return expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
  }

  async function guardar(): Promise<void> {
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }))).click();
  }

  it('valida los campos sin enviar nada y se cierra sin cambios', async () => {
    const resultado = abrir({ modo: 'alta' });
    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getAriaLabel()).toBe('Nueva comunidad');

    await guardar();

    expect(await dialogo.getText()).toContain('Indica el código INE de la comunidad.');
    expect(await dialogo.getText()).toContain('Indica el nombre de la comunidad.');
    http.expectNone({ method: 'POST', url: '/api/communities' });

    // Sin cambios, Cancelar cierra directamente
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await expect(resultado).resolves.toBeNull();
    await cerrado();
  });

  it('abre con el foco en su primer campo, no en la cruz ni en el contenedor', async () => {
    // Este DOM de pruebas no da geometría a los controles y, sin ella, CDK los
    // considera invisibles y no los enfoca
    const geometria = vi
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{ width: 10, height: 10 } as DOMRect] as unknown as DOMRectList);

    try {
      const resultado = abrir({ modo: 'alta' });
      await documentos.getHarness(MatDialogHarness);

      await expect
        .poll(() => document.activeElement?.getAttribute('formcontrolname'))
        .toBe('codigo');

      // Sin cambios, Cancelar cierra directamente
      await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
      await expect(resultado).resolves.toBeNull();
      await cerrado();
    } finally {
      geometria.mockRestore();
    }
  });

  it('rechaza un código que no son dos dígitos', async () => {
    const resultado = abrir({ modo: 'alta' });
    await documentos.getHarness(MatDialogHarness);
    escribir('codigo', '971');
    escribir('nombre', 'De prueba');

    await guardar();

    expect(await (await documentos.getHarness(MatDialogHarness)).getText()).toContain(
      'El código INE son dos dígitos; los ceros iniciales cuentan.',
    );
    http.expectNone({ method: 'POST', url: '/api/communities' });

    // Había cambios: antes de descartarlos pide confirmación
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Descartar' }))).click();
    await expect(resultado).resolves.toBeNull();
    await cerrado();
  });

  it('solo envía una vez aunque se pulse Guardar dos veces', async () => {
    const resultado = abrir({ modo: 'alta' });
    await documentos.getHarness(MatDialogHarness);
    escribir('codigo', '97');
    escribir('nombre', 'De prueba');

    // Un doble envío del formulario: el segundo llega mientras guarda
    const formulario = document.querySelector('mat-dialog-container form')!;
    formulario.dispatchEvent(new Event('submit'));
    formulario.dispatchEvent(new Event('submit'));

    // Durante el guardado el botón queda deshabilitado y rotulado
    expect(
      await (
        await documentos.getHarness(MatButtonHarness.with({ text: 'Guardando…' }))
      ).isDisabled(),
    ).toBe(true);
    const alta = http.expectOne({ method: 'POST', url: '/api/communities' });
    expect(alta.request.body).toEqual({ code: '97', name: 'De prueba' });
    alta.flush(CREADA);

    await expect(resultado).resolves.toEqual(CREADA);
    await cerrado();
  });

  it('conserva el formulario si el servidor lo rechaza y explica el duplicado junto al código', async () => {
    const resultado = abrir({ modo: 'alta' });
    await documentos.getHarness(MatDialogHarness);
    escribir('codigo', '01');
    escribir('nombre', 'Duplicada');

    await guardar();
    http
      .expectOne({ method: 'POST', url: '/api/communities' })
      .flush({ detail: 'El código indicado ya existe.' }, { status: 409, statusText: 'Conflict' });
    await ciclos();

    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getText()).toContain('Ya hay una comunidad con ese código INE.');
    expect(valorDe('codigo')).toBe('01');
    expect(valorDe('nombre')).toBe('Duplicada');

    // Corregido el código, el reintento guarda y cierra
    escribir('codigo', '97');
    await guardar();
    http.expectOne({ method: 'POST', url: '/api/communities' }).flush(CREADA);
    await expect(resultado).resolves.toEqual(CREADA);
    await cerrado();
  });

  it('al editar no deja cambiar el código y solo envía el nombre', async () => {
    const resultado = abrir({ modo: 'edicion', comunidad: ANDALUCIA });
    await documentos.getHarness(MatDialogHarness);
    expect(await (await documentos.getHarness(MatDialogHarness)).getAriaLabel()).toBe(
      'Editar comunidad',
    );
    expect(valorDe('codigo')).toBe('01');
    expect(
      document.querySelector<HTMLInputElement>(
        'mat-dialog-container input[formControlName="codigo"]',
      )!.readOnly,
    ).toBe(true);

    escribir('nombre', 'Andalucía occidental');
    await guardar();

    const edicion = http.expectOne({ method: 'PATCH', url: '/api/communities/01' });
    expect(edicion.request.body).toEqual({ name: 'Andalucía occidental' });
    edicion.flush({ ...ANDALUCIA, name: 'Andalucía occidental' });
    await expect(resultado).resolves.toEqual({ ...ANDALUCIA, name: 'Andalucía occidental' });
    await cerrado();
  });

  it('pide confirmación antes de descartar cambios, por cada vía de cierre', async () => {
    for (const cierre of ['Cancelar', 'cruz', 'escape', 'fondo'] as const) {
      const resultado = abrir({ modo: 'alta' });
      await documentos.getHarness(MatDialogHarness);
      escribir('nombre', 'Sin guardar');

      if (cierre === 'Cancelar') {
        await (await documentos.getHarness(MatButtonHarness.with({ text: cierre }))).click();
      } else {
        intentarCerrar(cierre);
      }

      // No se cierra: pide confirmación y el formulario sigue ahí
      const confirmacion = await dialogoConTitulo(documentos, 'Descartar cambios');
      expect(await confirmacion.getText()).toContain('Tienes cambios sin guardar');
      expect(valorDe('nombre')).toBe('Sin guardar');

      // Cancelar la confirmación deja el diálogo abierto con sus cambios
      await (await confirmacion.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
      await expect
        .poll(async () => (await documentos.getAllHarnesses(MatDialogHarness)).length)
        .toBe(1);
      expect(valorDe('nombre')).toBe('Sin guardar');

      // Al descartar se cierra, sin haber enviado nada
      if (cierre === 'Cancelar') {
        await (await documentos.getHarness(MatButtonHarness.with({ text: cierre }))).click();
      } else {
        intentarCerrar(cierre);
      }
      const segunda = await dialogoConTitulo(documentos, 'Descartar cambios');
      await (await segunda.getHarness(MatButtonHarness.with({ text: 'Descartar' }))).click();
      await expect(resultado).resolves.toBeNull();
      await cerrado();
    }
    http.expectNone({ method: 'POST', url: '/api/communities' });
  });
});
