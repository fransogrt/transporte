import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../../app.routes';

describe('Página de acceso', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('presenta el acceso de cliente con CIF y contraseña', async () => {
    const harness = await RouterTestingHarness.create('/acceso');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Accede a tu cuenta');
    expect(pagina.querySelector('main h2')?.textContent?.trim()).toBe('Portal del cliente');

    const etiquetas = [...pagina.querySelectorAll('main form mat-label')].map((etiqueta) =>
      etiqueta.textContent?.trim(),
    );
    expect(etiquetas).toEqual(['CIF', 'Contraseña']);
  });

  it('abre el acceso de trabajadores por la dirección', async () => {
    const harness = await RouterTestingHarness.create('/acceso?perfil=trabajador');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('main h2')?.textContent?.trim()).toBe('Acceso de trabajadores');
    expect(pagina.querySelector('main mat-label')?.textContent?.trim()).toBe('Correo electrónico');
  });

  it('cambia el identificador al elegir trabajador', async () => {
    const harness = await RouterTestingHarness.create('/acceso');
    const pagina = harness.routeNativeElement!;

    const opciones = pagina.querySelectorAll<HTMLButtonElement>('mat-button-toggle button');
    opciones[1].click();
    await harness.fixture.whenStable();

    expect(pagina.querySelector('main mat-label')?.textContent?.trim()).toBe('Correo electrónico');
  });

  it('valida el formulario y avisa de que la autenticación no está conectada', async () => {
    const harness = await RouterTestingHarness.create('/acceso');
    const pagina = harness.routeNativeElement!;

    pagina.querySelector<HTMLButtonElement>('main form button[type="submit"]')!.click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector('[role="status"]')).toBeNull();

    const identificador = pagina.querySelector<HTMLInputElement>(
      'input[formControlName="identificador"]',
    )!;
    identificador.value = 'B46987654';
    identificador.dispatchEvent(new Event('input'));

    const contrasena = pagina.querySelector<HTMLInputElement>(
      'input[formControlName="contrasena"]',
    )!;
    contrasena.value = 'secreto-2026';
    contrasena.dispatchEvent(new Event('input'));

    pagina.querySelector<HTMLButtonElement>('main form button[type="submit"]')!.click();
    await harness.fixture.whenStable();

    expect(pagina.querySelector('[role="status"]')?.textContent).toContain(
      'La autenticación todavía no está conectada',
    );
  });
});
