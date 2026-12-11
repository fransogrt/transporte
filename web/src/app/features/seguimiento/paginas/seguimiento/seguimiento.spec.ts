import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../../app.routes';

describe('Página de seguimiento', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('muestra el título y el buscador de expediciones', async () => {
    const harness = await RouterTestingHarness.create('/seguimiento');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Localiza tu expedición');
    expect(pagina.querySelector('main mat-label')?.textContent?.trim()).toBe(
      'Número de expedición',
    );
  });

  it('muestra el error al consultar con el campo vacío', async () => {
    const harness = await RouterTestingHarness.create('/seguimiento');
    const pagina = harness.routeNativeElement!;

    pagina.querySelector<HTMLButtonElement>('main form button[type="submit"]')!.click();
    await harness.fixture.whenStable();

    expect(pagina.querySelector('main mat-error')?.textContent?.trim()).toBe(
      'Escribe un número válido: TLV seguido de seis dígitos.',
    );
    expect(pagina.querySelector('[role="status"]')).toBeNull();
  });

  it('consulta un número válido y lo conserva en la dirección', async () => {
    const harness = await RouterTestingHarness.create('/seguimiento');
    const pagina = harness.routeNativeElement!;

    const entrada = pagina.querySelector<HTMLInputElement>('input[formControlName="numero"]')!;
    entrada.value = 'TLV-000418';
    entrada.dispatchEvent(new Event('input'));

    pagina.querySelector<HTMLButtonElement>('main form button[type="submit"]')!.click();
    await harness.fixture.whenStable();

    expect(pagina.querySelector('[role="status"]')?.textContent).toContain('TLV-000418');
    expect(pagina.querySelector('[role="status"]')?.textContent).toContain(
      'La consulta en línea todavía no está disponible',
    );
    expect(TestBed.inject(Router).url).toBe('/seguimiento?numero=TLV-000418');
  });

  it('parte del número recibido por la dirección', async () => {
    const harness = await RouterTestingHarness.create('/seguimiento?numero=TLV-000418');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector<HTMLInputElement>('input[formControlName="numero"]')?.value).toBe(
      'TLV-000418',
    );
    expect(pagina.querySelector('[role="status"]')).not.toBeNull();
  });
});
