import { TestBed } from '@angular/core/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../../app.routes';

describe('Mis datos del cliente', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('muestra la cabecera de cliente y el formulario con el CIF de solo lectura', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('h1')?.textContent?.trim()).toBe('Mis datos');
    expect(pagina.querySelector('main')?.textContent).not.toContain(
      'Cuenta de cliente / Perfil empresarial',
    );
    expect(pagina.querySelector('.mis-datos__identidad')).toBeNull();
    const cif = pagina.querySelector<HTMLInputElement>('input[formControlName="cif"]')!;
    expect(cif.value).toBe('B46987654');
    expect(cif.readOnly).toBe(true);
    const contrasena = pagina.querySelector<HTMLInputElement>(
      'input[formControlName="contrasena"]',
    );
    expect(contrasena).toBeNull();
    expect(pagina.querySelector('mat-hint')).toBeNull();
    expect(pagina.querySelector('h2')?.textContent?.trim()).toBe('Información de la empresa');
    const texto = pagina.querySelector('main')?.textContent ?? '';
    expect(texto).not.toContain('Vista de ejemplo');
    expect(texto).not.toContain('no se cambia');
    expect(texto).not.toContain('no se puede cambiar');

    const acciones = [...pagina.querySelectorAll('nav button, nav a')].map((elemento) =>
      elemento.textContent?.trim(),
    );
    expect(acciones).toEqual(['Calcular', 'Seguimiento', 'Pedidos', 'Expediciones', 'Carrito']);
    expect(pagina.querySelector('nav')?.textContent).not.toContain('Mis datos');
    expect(pagina.querySelector('.cabecera__marca img')?.getAttribute('src')).toBe(
      'identidad/isotipo-tl-blanco.png',
    );
    const usuario = pagina.querySelector<HTMLButtonElement>('button.cabecera__usuario');
    expect(usuario?.getAttribute('aria-haspopup')).toBe('menu');
    expect(usuario?.getAttribute('aria-label')).toBe('Cuenta de Fábrica Hermanos García S.L.');
    expect(usuario?.querySelector('img.cabecera__usuario-icono')).not.toBeNull();
    expect(usuario?.querySelector('img.cabecera__usuario-icono')?.getAttribute('src')).toBe(
      'identidad/usuario-por-defecto.png',
    );
    expect(usuario?.textContent?.trim()).toBe('');
    expect(pagina.querySelector('header')?.textContent).not.toContain(
      'Fábrica Hermanos García S.L.',
    );
    expect(pagina.querySelector('.cabecera__area')?.textContent?.trim()).toBe('Portal del cliente');
    const salirEnBarra = [...pagina.querySelectorAll('header button')].some(
      (boton) => boton.textContent?.trim() === 'Salir',
    );
    expect(salirEnBarra).toBe(false);
    expect(pagina.querySelector('.cabecera__menu')?.getAttribute('aria-label')).toBe(
      'Abrir el menú del portal',
    );
    expect(pagina.querySelector('nav')?.textContent).not.toContain('Registrarse');
  });

  it('marca los errores de los campos al intentar guardar datos inválidos', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const pagina = harness.routeNativeElement!;
    const nombre = pagina.querySelector<HTMLInputElement>('input[formControlName="nombre"]')!;
    const email = pagina.querySelector<HTMLInputElement>('input[formControlName="email"]')!;
    const telefono = pagina.querySelector<HTMLInputElement>('input[formControlName="telefono"]')!;
    const iban = pagina.querySelector<HTMLInputElement>('input[formControlName="iban"]')!;
    nombre.value = '';
    nombre.dispatchEvent(new Event('input'));
    email.value = 'no-es-un-email';
    email.dispatchEvent(new Event('input'));
    telefono.value = 'abc';
    telefono.dispatchEvent(new Event('input'));
    iban.value = 'invalido';
    iban.dispatchEvent(new Event('input'));

    pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await harness.fixture.whenStable();

    expect([...pagina.querySelectorAll('mat-error')].map((e) => e.textContent?.trim())).toEqual([
      'Indica el nombre de la empresa.',
      'Indica un email de contacto válido.',
      'Indica un teléfono de contacto válido.',
      'Escribe un IBAN español válido: ES, dos dígitos y veinte más, en grupos de cuatro.',
    ]);
    expect(pagina.querySelector('[role="status"]')).toBeNull();
  });

  it('rechaza un IBAN con formato correcto pero dígitos de control incorrectos', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const pagina = harness.routeNativeElement!;
    const iban = pagina.querySelector<HTMLInputElement>('input[formControlName="iban"]')!;
    iban.value = 'ES79 1234 0001 2000 0012 3456';
    iban.dispatchEvent(new Event('input'));
    pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await harness.fixture.whenStable();

    expect(pagina.querySelector('mat-error')?.textContent).toContain('IBAN español válido');
    expect(pagina.querySelector('[role="status"]')).toBeNull();
  });

  it('descarta ediciones al cancelar sin salir de la vista', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const pagina = harness.routeNativeElement!;
    const nombre = pagina.querySelector<HTMLInputElement>('input[formControlName="nombre"]')!;
    nombre.value = 'Otra empresa';
    nombre.dispatchEvent(new Event('input'));
    const cancelar = [...pagina.querySelectorAll<HTMLButtonElement>('form button')].find(
      (boton) => boton.textContent?.trim() === 'Cancelar',
    )!;
    cancelar.click();
    await harness.fixture.whenStable();

    expect(nombre.value).toBe('Fábrica Hermanos García S.L.');
    expect(TestBed.inject(Router).url).toBe('/mis-datos');
    expect(pagina.querySelector('[role="status"]')?.textContent).toContain('descartado');
  });

  it('no simula guardado, cambio de contraseña ni cierre de sesión', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const pagina = harness.routeNativeElement!;
    pagina.querySelector<HTMLButtonElement>('button[type="submit"]')!.click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector('[role="status"]')?.textContent).toContain('no se han guardado');

    [...pagina.querySelectorAll('button')]
      .find((boton) => boton.textContent?.trim() === 'Cambiar la contraseña')!
      .click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector('[role="status"]')?.textContent).toContain(
      'todavía no está disponible',
    );

    pagina.querySelector<HTMLButtonElement>('button.cabecera__usuario')!.click();
    await harness.fixture.whenStable();
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    const cuenta = await documentos.getHarness(
      MatMenuHarness.with({ selector: '.cabecera__usuario' }),
    );
    await cuenta.clickItem({ text: 'Salir' });
    await harness.fixture.whenStable();
    expect(pagina.querySelector('[role="status"]')?.textContent).toContain('No hay ninguna sesión');
  });

  it('abre el aviso de cálculo desde la cabecera del cliente', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const pagina = harness.routeNativeElement!;
    pagina.querySelector<HTMLButtonElement>('nav button')!.click();

    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getText()).toContain('El cotizador todavía no está disponible.');
    await dialogo.close();
  });

  it('aplica la variante oscura solo a la cabecera de cliente', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    expect(harness.routeNativeElement!.querySelector('header.cabecera--portal')).not.toBeNull();

    await harness.navigateByUrl('/registro');
    expect(harness.routeNativeElement!.querySelector('header.cabecera')).not.toBeNull();
    expect(harness.routeNativeElement!.querySelector('header.cabecera--portal')).toBeNull();
  });

  it('abre el desplegable de cuenta con los datos y la salida', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    const cuenta = await documentos.getHarness(
      MatMenuHarness.with({ selector: '.cabecera__usuario' }),
    );
    await cuenta.open();
    await harness.fixture.whenStable();
    const datos = document.querySelector('.cabecera__usuario-datos')?.textContent ?? '';
    expect(datos).toContain('Fábrica Hermanos García S.L.');
    expect(datos).toContain('administracion@fhgarcia.es');
    const etiquetas = await Promise.all((await cuenta.getItems()).map((item) => item.getText()));
    expect(etiquetas).toEqual(['Mis datos', 'Salir']);
    await cuenta.close();
  });

  it('incluye las acciones de cliente en el menú compacto', async () => {
    const harness = await RouterTestingHarness.create('/mis-datos');
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    const compacto = await documentos.getHarness(
      MatMenuHarness.with({ selector: '.cabecera__menu' }),
    );
    await compacto.open();
    const etiquetas = await Promise.all((await compacto.getItems()).map((item) => item.getText()));
    expect(etiquetas).toEqual([
      'Calcular',
      'Seguimiento',
      'Pedidos',
      'Expediciones',
      'Carrito',
      'Salir',
    ]);
  });
});
