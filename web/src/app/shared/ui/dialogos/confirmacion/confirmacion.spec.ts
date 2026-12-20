import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';

import { DatosConfirmacion } from './confirmacion';
import { ConfirmacionService } from './confirmacion-service';

/** Componente anfitrión vacío: el diálogo vive en el overlay del documento. */
@Component({ template: '' })
class AnfitrionPrueba {}

/** Abre la confirmación y prepara el cargador de harnesses del documento. */
function abrir(datos: Partial<DatosConfirmacion> = {}) {
  const fixture = TestBed.createComponent(AnfitrionPrueba);
  const resultado = TestBed.inject(ConfirmacionService).open(
    { titulo: 'Eliminar comunidad' },
    {
      mensaje: '¿Seguro que quieres eliminar «Asturias»?',
      detalle: 'Esta acción no se puede deshacer.',
      ...datos,
    },
  );
  return { resultado, documentos: TestbedHarnessEnvironment.documentRootLoader(fixture) };
}

describe('Confirmación genérica', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('escribe la pregunta y solo acepta con su botón', async () => {
    const { resultado, documentos } = abrir();
    const dialogo = await documentos.getHarness(MatDialogHarness);

    expect(await dialogo.getAriaLabel()).toBe('Eliminar comunidad');
    expect(await dialogo.getText()).toContain('¿Seguro que quieres eliminar «Asturias»?');
    expect(await dialogo.getText()).toContain('Esta acción no se puede deshacer.');

    await (await documentos.getHarness(MatButtonHarness.with({ text: 'Aceptar' }))).click();
    await expect(resultado).resolves.toBe(true);
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
  });

  it('abre con el foco en «Cancelar»: aceptar exige un paso deliberado', async () => {
    // Este DOM de pruebas no da geometría a los controles y, sin ella, CDK los
    // considera invisibles y no los enfoca
    const geometria = vi
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{ width: 10, height: 10 } as DOMRect] as unknown as DOMRectList);

    try {
      const { documentos } = abrir();
      await documentos.getHarness(MatDialogHarness);

      await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Cancelar');
    } finally {
      geometria.mockRestore();
    }
  });

  it('admite textos propios en sus botones', async () => {
    const { documentos } = abrir({ textoAceptar: 'Continuar', textoCancelar: 'Volver' });
    await documentos.getHarness(MatDialogHarness);

    expect(
      await (await documentos.getHarness(MatButtonHarness.with({ text: 'Continuar' }))).getText(),
    ).toBe('Continuar');
    expect(
      await (await documentos.getHarness(MatButtonHarness.with({ text: 'Volver' }))).getText(),
    ).toBe('Volver');
  });

  it('cancela con su botón, con la cruz, con Escape y con un clic fuera', async () => {
    for (const cierre of ['botón', 'cruz', 'escape', 'fondo'] as const) {
      const { resultado, documentos } = abrir();
      await documentos.getHarness(MatDialogHarness);
      if (cierre === 'botón') {
        await (await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
      } else if (cierre === 'cruz') {
        document
          .querySelector<HTMLButtonElement>('mat-dialog-container button[aria-label="Cerrar"]')!
          .click();
      } else if (cierre === 'escape') {
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }));
      } else {
        document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
      }
      await expect(resultado).resolves.toBe(false);
      await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    }
  });
});
