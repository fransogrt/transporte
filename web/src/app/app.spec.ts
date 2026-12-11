import { TestBed } from '@angular/core/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideRouter, Router } from '@angular/router';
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

  it('muestra la portada y permite abrir y cerrar el aviso de cotización desde la cabecera', async () => {
    const harness = await RouterTestingHarness.create('/');
    const portada = harness.routeNativeElement!;

    const boton = portada.querySelector<HTMLButtonElement>('nav button')!;
    expect(boton.textContent?.trim()).toBe('Calcular');
    boton.click();

    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getAriaLabel()).toBe('Calcular expedición');
    expect(await dialogo.getText()).toContain('El cotizador todavía no está disponible.');

    await dialogo.close();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
  });

  it('muestra la cabecera común con el logo y las acciones públicas', async () => {
    const harness = await RouterTestingHarness.create('/');
    const portada = harness.routeNativeElement!;

    expect(portada.querySelector('header img')?.getAttribute('alt')).toBe('Transportes Levante');

    const acciones = [...portada.querySelectorAll('nav button')].map((b) => b.textContent?.trim());
    expect(acciones).toEqual(['Calcular', 'Seguimiento', 'Entrar', 'Registrarse']);
  });

  it('lleva de la cabecera a la página de registro', async () => {
    const harness = await RouterTestingHarness.create('/');
    const portada = harness.routeNativeElement!;

    const boton = [...portada.querySelectorAll<HTMLButtonElement>('nav button')].find(
      (b) => b.textContent?.trim() === 'Registrarse',
    )!;
    boton.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/registro');
  });

  it('muestra el footer con el logo y el ejercicio en curso', async () => {
    const harness = await RouterTestingHarness.create('/');
    const portada = harness.routeNativeElement!;

    // El logo del footer es decorativo; el copyright nombra a la empresa
    expect(portada.querySelector('footer img')?.getAttribute('alt')).toBe('');
    expect(portada.querySelector('footer p')?.textContent).toContain(
      `© ${new Date().getFullYear()} Transportes Levante`,
    );
  });
});
