import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../../app.routes';

describe('Portada', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('presenta el título, el buscador de seguimiento y los tres accesos', async () => {
    const harness = await RouterTestingHarness.create('/');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('h1')?.textContent).toContain('Tu mercancía');

    const etiquetas = [...pagina.querySelectorAll('main form mat-label')].map((etiqueta) =>
      etiqueta.textContent?.trim(),
    );
    expect(etiquetas).toContain('Número de expedición');

    const accesos = [...pagina.querySelectorAll('main nav a')].map((acceso) =>
      acceso.textContent?.trim(),
    );
    expect(accesos).toEqual(['Hazte cliente', 'Entrar', 'Acceso trabajadores']);
  });

  it('muestra el error del número de expedición al buscar con el campo vacío', async () => {
    const harness = await RouterTestingHarness.create('/');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelectorAll('main mat-error').length).toBe(0);

    pagina.querySelector<HTMLButtonElement>('main form button[type="submit"]')!.click();
    await harness.fixture.whenStable();

    expect(pagina.querySelector('main mat-error')?.textContent?.trim()).toBe(
      'Escribe un número válido: TLV seguido de seis dígitos.',
    );
  });

  it('lleva el número de expedición al buscador de seguimiento', async () => {
    const harness = await RouterTestingHarness.create('/');
    const pagina = harness.routeNativeElement!;

    const entrada = pagina.querySelector<HTMLInputElement>('input[formControlName="numero"]')!;
    entrada.value = 'tlv-000418';
    entrada.dispatchEvent(new Event('input'));

    pagina.querySelector<HTMLButtonElement>('main form button[type="submit"]')!.click();
    await harness.fixture.whenStable();

    expect(TestBed.inject(Router).url).toBe('/seguimiento?numero=TLV-000418');
  });
});
