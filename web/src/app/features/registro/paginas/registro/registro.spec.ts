import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../../app.routes';

describe('Página de registro', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('muestra el título y los campos del formulario de registro', async () => {
    const harness = await RouterTestingHarness.create('/registro');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Registrarse');
    expect(
      pagina.querySelector('main.registro > .registro__contenido > .registro__panel form'),
    ).not.toBeNull();
    expect(pagina.querySelector('mlt-footer')).not.toBeNull();
    const contenido = pagina.querySelector<HTMLElement>('main.registro')!;
    expect(getComputedStyle(contenido).display).toBe('flex');
    expect(getComputedStyle(contenido).alignItems).toBe('center');

    const etiquetas = [...pagina.querySelectorAll('mat-form-field mat-label')].map((etiqueta) =>
      etiqueta.textContent?.trim(),
    );
    expect(etiquetas).toEqual(['Nombre de la empresa', 'CIF', 'IBAN', 'Contraseña']);
  });

  it('muestra los errores junto a los campos al enviar el formulario vacío', async () => {
    const harness = await RouterTestingHarness.create('/registro');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelectorAll('mat-error').length).toBe(0);

    const boton = pagina.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    boton.click();
    await harness.fixture.whenStable();

    const errores = [...pagina.querySelectorAll('mat-error')].map((error) =>
      error.textContent?.trim(),
    );
    expect(errores).toEqual([
      'Indica el nombre de la empresa.',
      'Escribe un CIF válido: letra, siete dígitos y dígito de control.',
      'Escribe un IBAN español válido: ES, dos dígitos y veinte más, en grupos de cuatro.',
      'La contraseña debe tener al menos ocho caracteres.',
    ]);
  });

  it('vuelve a la portada al cancelar', async () => {
    const harness = await RouterTestingHarness.create('/registro');
    const pagina = harness.routeNativeElement!;

    const boton = pagina.querySelector<HTMLButtonElement>('form button[type="button"]')!;
    boton.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('simula el registro con el formulario válido y vuelve a la portada', async () => {
    const harness = await RouterTestingHarness.create('/registro');
    const pagina = harness.routeNativeElement!;

    const valores: Array<[string, string]> = [
      ['empresa', 'Fábrica Hermanos García S.L.'],
      ['cif', 'B46987654'],
      ['iban', 'ES79 1234 0001 2000 0012 3456'],
      ['contrasena', 'verano-2026'],
    ];
    for (const [campo, valor] of valores) {
      const entrada = pagina.querySelector<HTMLInputElement>(`input[formControlName="${campo}"]`)!;
      entrada.value = valor;
      entrada.dispatchEvent(new Event('input'));
    }

    const boton = pagina.querySelector<HTMLButtonElement>('form button[type="submit"]')!;
    boton.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/');
  });
});
