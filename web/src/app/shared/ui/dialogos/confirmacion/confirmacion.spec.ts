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

  it('una confirmación destructiva distingue su botón de aceptar y lee lo irreversible con peso', async () => {
    // Sin `peligrosa`, como «Cambiar de comunidad», aceptar es el botón relleno de siempre
    const aviso = abrir();
    await aviso.documentos.getHarness(MatDialogHarness);
    expect(
      document.querySelectorAll(
        'mat-dialog-container .confirmacion__aceptar--peligroso, mat-dialog-container .confirmacion__detalle--peligroso',
      ).length,
    ).toBe(0);
    await (await aviso.documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }))).click();
    await expect(aviso.resultado).resolves.toBe(false);
    await expect.poll(() => aviso.documentos.hasHarness(MatDialogHarness)).toBe(false);

    // Este DOM de pruebas no da geometría a los controles y, sin ella, CDK los
    // considera invisibles y no los enfoca
    const geometria = vi
      .spyOn(Element.prototype, 'getClientRects')
      .mockReturnValue([{ width: 10, height: 10 } as DOMRect] as unknown as DOMRectList);

    try {
      const destructiva = abrir({ peligrosa: true });
      await destructiva.documentos.getHarness(MatDialogHarness);
      // Aceptar es el botón peligroso, en rojo de baliza con etiqueta blanca; «Cancelar» no
      const aceptar = document.querySelector(
        'mat-dialog-container .confirmacion__aceptar--peligroso',
      );
      expect(aceptar?.textContent?.trim()).toBe('Aceptar');
      expect(
        document.querySelectorAll('mat-dialog-container .confirmacion__acciones button').length,
      ).toBe(2);
      expect(
        document
          .querySelector('mat-dialog-container .confirmacion__detalle--peligroso')
          ?.textContent?.trim(),
      ).toBe('Esta acción no se puede deshacer.');
      // Aceptar sigue sin ser el foco al abrir: lo recibe «Cancelar» (ADR-18)
      await expect.poll(() => document.activeElement?.textContent?.trim()).toBe('Cancelar');
      await (
        await destructiva.documentos.getHarness(MatButtonHarness.with({ text: 'Aceptar' }))
      ).click();
      await expect(destructiva.resultado).resolves.toBe(true);
      await expect.poll(() => destructiva.documentos.hasHarness(MatDialogHarness)).toBe(false);
    } finally {
      geometria.mockRestore();
    }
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
