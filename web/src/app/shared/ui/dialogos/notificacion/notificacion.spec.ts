import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';

import { NotificacionService } from './notificacion-service';

/** Componente anfitrión vacío: el aviso vive en el overlay del documento. */
@Component({ template: '' })
class AnfitrionPrueba {}

type Metodo = 'exito' | 'error' | 'advertencia';

/** Abre un aviso y devuelve su harness, el abierto para ese mensaje y con el contenido ya visible. */
async function abrir(metodo: Metodo, mensaje: string): Promise<MatSnackBarHarness> {
  const fixture = TestBed.createComponent(AnfitrionPrueba);
  const documentos = TestbedHarnessEnvironment.documentRootLoader(fixture);
  TestBed.inject(NotificacionService)[metodo](mensaje);
  let aviso: MatSnackBarHarness | undefined;
  await expect
    .poll(async () => {
      for (const candidato of await documentos.getAllHarnesses(MatSnackBarHarness)) {
        if ((await (await candidato.host()).text()).includes(mensaje)) {
          aviso = candidato;
          return true;
        }
      }
      return false;
    })
    .toBe(true);
  return aviso!;
}

describe('Notificaciones', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
  });

  it('abre el aviso en la esquina inferior derecha, con su tipo dicho con texto', async () => {
    // La posición la decide el servicio al abrir el aviso
    const espia = vi.spyOn(TestBed.inject(MatSnackBar), 'openFromComponent');

    const aviso = await abrir('exito', '«Andalucía» se ha creado.');

    const texto = await (await aviso.host()).text();
    expect(texto).toContain('Éxito.');
    expect(texto).toContain('«Andalucía» se ha creado.');
    expect(espia).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ horizontalPosition: 'right', verticalPosition: 'bottom' }),
    );
    // El icono es decorativo y el tipo no depende solo del color
    expect(document.querySelector('.c-notificacion[data-tipo="exito"]')).not.toBeNull();
    expect(document.querySelector('.c-notificacion svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(await aviso.getAriaLive()).toBe('polite');
  });

  it('distingue advertencia y error con su nombre y su urgencia', async () => {
    const advertencia = await abrir('advertencia', '«Córdoba» no se puede eliminar.');
    expect(await (await advertencia.host()).text()).toContain('Atención.');
    expect(await advertencia.getAriaLive()).toBe('polite');

    // Un aviso nuevo sustituye al anterior: queda uno solo, el del error
    const error = await abrir('error', 'No se ha podido guardar.');
    expect(await (await error.host()).text()).toContain('Error.');
    expect(await error.getAriaLive()).toBe('assertive');
    // Milisegundos que permanece cada aviso antes de cerrarse solo
    const espia = vi.spyOn(TestBed.inject(MatSnackBar), 'openFromComponent');
    TestBed.inject(NotificacionService).exito('Guardado.');
    TestBed.inject(NotificacionService).error('Fallo.');
    expect(espia.mock.calls.map(([, configuracion]) => configuracion?.duration)).toEqual([
      4000, 8000,
    ]);
  });

  it('se cierra con su botón', async () => {
    const aviso = await abrir('exito', 'Guardado.');
    const documentos = TestbedHarnessEnvironment.documentRootLoader(
      TestBed.createComponent(AnfitrionPrueba),
    );

    await (
      await documentos.getHarness(MatButtonHarness.with({ selector: '.c-notificacion__cerrar' }))
    ).click();

    await expect.poll(() => aviso.isDismissed()).toBe(true);
  });
});
