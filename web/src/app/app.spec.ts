import { TestBed } from '@angular/core/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { App } from './app';
import { routes } from './app.routes';

describe('Web pública', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('mantiene el router como punto de entrada de la aplicación', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('router-outlet')).not.toBeNull();
  });

  it('muestra la portada y permite abrir y cerrar el aviso de cotización', async () => {
    const harness = await RouterTestingHarness.create('/');
    const portada = harness.routeNativeElement!;
    expect(portada.querySelector('h1')?.textContent).toBe('Transportes Levante');

    const boton = portada.querySelector('button')!;
    expect(boton.textContent?.trim()).toBe('Calcular expedición');
    boton.click();

    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getAriaLabel()).toBe('Calcular expedición');
    expect(await dialogo.getText()).toContain('El cotizador todavía no está disponible.');

    await dialogo.close();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
  });
});
