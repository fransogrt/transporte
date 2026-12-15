import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatMenuHarness } from '@angular/material/menu/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../../app.routes';
import { MUNICIPIOS_EJEMPLO } from './datos-ejemplo';

/** La fila del listado cuyo código INE es el dado: el nombre puede repetirse en otra columna. */
function filaPorCodigo(pagina: Element, codigo: string): HTMLTableRowElement {
  return [...pagina.querySelectorAll<HTMLTableRowElement>('tbody tr')].find(
    (fila) => fila.querySelector('.c-tabla__codigo')?.textContent?.trim() === codigo,
  )!;
}

/** El botón del elemento cuyo texto visible coincide exactamente. */
function botonDe(elemento: Element, texto: string): HTMLButtonElement {
  return [...elemento.querySelectorAll('button')].find(
    (boton) => boton.textContent?.trim() === texto,
  )!;
}

/** Deja pasar microtareas y macrotareas pendientes sin avanzar el reloj. */
async function ciclos(veces = 2): Promise<void> {
  for (let i = 0; i < veces; i++) {
    await new Promise((resolver) => setTimeout(resolver, 0));
  }
}

/** Abre el diálogo de municipio, elige la provincia y guarda con los campos dados. */
async function guardarMunicipio(
  fixture: ComponentFixture<unknown>,
  datos: { codigo: string; nombre: string; provincia: string },
): Promise<void> {
  const documentos = TestbedHarnessEnvironment.documentRootLoader(fixture);
  const contenedor = document.querySelector('mat-dialog-container')!;
  const codigo = contenedor.querySelector<HTMLInputElement>('input[formControlName="codigo"]')!;
  codigo.value = datos.codigo;
  codigo.dispatchEvent(new Event('input'));
  const nombre = contenedor.querySelector<HTMLInputElement>('input[formControlName="nombre"]')!;
  nombre.value = datos.nombre;
  nombre.dispatchEvent(new Event('input'));

  const dialogo = await documentos.getHarness(MatDialogHarness);
  const provincia = await dialogo.getHarness(MatSelectHarness);
  await provincia.open();
  await provincia.clickOptions({ text: datos.provincia });

  const guardar = await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }));
  await guardar.click();
}

describe('Municipios del panel de trabajador', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('muestra el panel del trabajador con su navegación y el listado de ejemplo', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('header.cabecera--portal')).not.toBeNull();
    expect(pagina.querySelector('h1')).toBeNull();
    expect(pagina.querySelector('h2')?.textContent?.trim()).toBe('Municipios del catálogo');
    expect(pagina.querySelector('.cabecera__area')?.textContent?.trim()).toBe(
      'Panel del trabajador',
    );
    const acciones = [...pagina.querySelectorAll('nav button, nav a')].map((elemento) =>
      elemento.textContent?.trim(),
    );
    expect(acciones).toEqual(['Pedidos', 'Expediciones', 'Clientes', 'Geografía', 'Facturas']);
    expect(pagina.querySelector('header')?.textContent).not.toContain('Portal del cliente');
    expect(pagina.querySelector('header')?.textContent).not.toContain('Mis datos');

    const usuario = pagina.querySelector<HTMLButtonElement>('button.cabecera__usuario');
    expect(usuario?.getAttribute('aria-label')).toBe('Cuenta de Carmen Sanchis Ferrer');

    const filas = [...pagina.querySelectorAll('tbody tr')];
    expect(filas.length).toBe(MUNICIPIOS_EJEMPLO.length);
    const primera = filas[0]!;
    expect(primera.querySelector('.c-tabla__codigo')?.textContent?.trim()).toBe('09001');
    expect(primera.textContent).toContain('Abajas');
    expect(pagina.textContent).toContain('Valencia/València');
    expect(pagina.querySelector('.municipios__recuento')?.textContent?.trim()).toBe(
      `${MUNICIPIOS_EJEMPLO.length} municipios`,
    );
  });

  it('incluye las secciones del trabajador y la salida en los menús', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    const compacto = await documentos.getHarness(
      MatMenuHarness.with({ selector: '.cabecera__menu' }),
    );
    await compacto.open();
    expect(await Promise.all((await compacto.getItems()).map((item) => item.getText()))).toEqual([
      'Pedidos',
      'Expediciones',
      'Clientes',
      'Geografía',
      'Facturas',
      'Salir',
    ]);
    await compacto.close();

    const cuenta = await documentos.getHarness(
      MatMenuHarness.with({ selector: '.cabecera__usuario' }),
    );
    await cuenta.open();
    const datos = document.querySelector('.cabecera__usuario-datos')?.textContent ?? '';
    expect(datos).toContain('Carmen Sanchis Ferrer');
    expect(datos).toContain('carmen.sanchis@transporteslevante.es');
    expect(await Promise.all((await cuenta.getItems()).map((item) => item.getText()))).toEqual([
      'Salir',
    ]);
    await cuenta.close();
  });

  it('filtra por provincia, busca por nombre y muestra el listado vacío', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    const provincia = await documentos.getHarness(MatSelectHarness);
    await provincia.open();
    await provincia.clickOptions({ text: 'Valencia/València' });
    await harness.fixture.whenStable();
    expect(pagina.querySelectorAll('tbody tr').length).toBe(4);
    expect(pagina.querySelector('.municipios__recuento')?.textContent?.trim()).toBe(
      `4 de ${MUNICIPIOS_EJEMPLO.length} municipios`,
    );

    const busqueda = pagina.querySelector<HTMLInputElement>('input[type="search"]')!;
    busqueda.value = 'gan';
    busqueda.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    const filas = [...pagina.querySelectorAll('tbody tr')];
    expect(filas.length).toBe(1);
    expect(filas[0]?.querySelector('.c-tabla__codigo')?.textContent?.trim()).toBe('46131');

    // La búsqueda ignora mayúsculas y tildes: «valencia» encuentra «València»
    busqueda.value = 'valencia';
    busqueda.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    expect(pagina.querySelectorAll('tbody tr').length).toBe(1);

    busqueda.value = 'inexistente';
    busqueda.dispatchEvent(new Event('input'));
    await harness.fixture.whenStable();
    expect(pagina.querySelectorAll('tbody tr').length).toBe(1);
    expect(pagina.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe(
      'No hay municipios que coincidan con el filtro.',
    );
  });

  it('valida el diálogo de alta y crea un municipio en los datos de ejemplo', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    botonDe(pagina, 'Nuevo municipio').click();
    await harness.fixture.whenStable();
    const guardar = await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }));
    await guardar.click();
    await harness.fixture.whenStable();
    expect(
      [...document.querySelectorAll('mat-error')].map((e) => e.textContent?.trim()),
    ).toEqual([
      'Indica el código INE del municipio.',
      'Indica el nombre del municipio.',
      'Elige la provincia del municipio.',
    ]);

    await guardarMunicipio(harness.fixture, {
      codigo: '09001',
      nombre: 'Pobla de Vallbona, la',
      provincia: 'Valencia/València',
    });
    await expect
      .poll(() => document.querySelector('mat-error')?.textContent?.trim())
      .toBe('Ya hay un municipio con ese código INE en los datos de ejemplo.');

    await guardarMunicipio(harness.fixture, {
      codigo: '46999',
      nombre: 'Pobla de Vallbona, la',
      provincia: 'Valencia/València',
    });

    await expect
      .poll(() => filaPorCodigo(pagina, '46999')?.textContent ?? '')
      .toContain('Pobla de Vallbona, la');
    await expect
      .poll(() => document.querySelector('[role="status"]')?.textContent)
      .toContain('nada se ha guardado en el servidor');
  });

  it('edita el nombre manteniendo el código de solo lectura y la provincia fija', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    botonDe(filaPorCodigo(pagina, '09001'), 'Editar').click();
    await harness.fixture.whenStable();

    const codigo = document.querySelector<HTMLInputElement>(
      'mat-dialog-container input[formControlName="codigo"]',
    )!;
    expect(codigo.value).toBe('09001');
    expect(codigo.readOnly).toBe(true);
    const provincia = document.querySelector('mat-dialog-container mat-select');
    expect(provincia?.getAttribute('aria-disabled')).toBe('true');

    const nombre = document.querySelector<HTMLInputElement>(
      'mat-dialog-container input[formControlName="nombre"]',
    )!;
    nombre.value = 'Abajas del ejemplo';
    nombre.dispatchEvent(new Event('input'));
    const guardar = await documentos.getHarness(MatButtonHarness.with({ text: 'Guardar' }));
    await guardar.click();

    await expect
      .poll(() => filaPorCodigo(pagina, '09001')?.textContent ?? '')
      .toContain('Abajas del ejemplo');
    await expect
      .poll(() => document.querySelector('[role="status"]')?.textContent)
      .toContain('nada se ha guardado en el servidor');
  });

  it('conserva todo sin cambios al cancelar el diálogo', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    botonDe(filaPorCodigo(pagina, '09001'), 'Editar').click();
    await harness.fixture.whenStable();

    const nombre = document.querySelector<HTMLInputElement>(
      'mat-dialog-container input[formControlName="nombre"]',
    )!;
    nombre.value = 'Otro nombre';
    nombre.dispatchEvent(new Event('input'));
    const cancelar = await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }));
    await cancelar.click();

    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    expect(pagina.querySelector('tbody')?.textContent).toContain('Abajas');
    expect(pagina.querySelector('tbody')?.textContent).not.toContain('Otro nombre');
    expect(pagina.querySelector('[role="status"]')).toBeNull();
  });

  it('no borra una capital ni un centro de zona y avisa del motivo', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;

    botonDe(filaPorCodigo(pagina, '09059'), 'Eliminar').click();
    await harness.fixture.whenStable();
    await expect
      .poll(() => document.querySelector('[role="status"]')?.textContent)
      .toContain('no se puede borrar: es la capital de su provincia');
    expect(pagina.querySelector('tbody')?.textContent).toContain('Burgos');

    botonDe(filaPorCodigo(pagina, '28079'), 'Eliminar').click();
    await harness.fixture.whenStable();
    await expect
      .poll(() => document.querySelector('[role="status"]')?.textContent)
      .toContain('es la capital de su provincia y el centro de su zona logística');
    expect(pagina.querySelector('tbody')?.textContent).toContain('Madrid');
  });

  it('borra un municipio ordinario solo al confirmar', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    botonDe(filaPorCodigo(pagina, '09001'), 'Eliminar').click();
    await harness.fixture.whenStable();
    await expect
      .poll(() => document.querySelector('mat-dialog-container')?.textContent)
      .toContain('¿Seguro que quieres borrar «Abajas»?');

    const cancelar = await documentos.getHarness(MatButtonHarness.with({ text: 'Cancelar' }));
    await cancelar.click();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    expect(pagina.querySelector('tbody')?.textContent).toContain('Abajas');
    expect(pagina.querySelector('[role="status"]')).toBeNull();

    botonDe(filaPorCodigo(pagina, '09001'), 'Eliminar').click();
    await harness.fixture.whenStable();
    const borrar = await documentos.getHarness(MatButtonHarness.with({ text: 'Borrar' }));
    await borrar.click();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    await ciclos();

    expect(pagina.querySelector('tbody')?.textContent).not.toContain('Abajas');
    expect(pagina.querySelector('.municipios__recuento')?.textContent?.trim()).toBe(
      `${MUNICIPIOS_EJEMPLO.length - 1} municipios`,
    );
    await expect
      .poll(() => document.querySelector('[role="status"]')?.textContent)
      .toContain('nada se ha borrado en el servidor');
  });

  it('avisa de las secciones del panel sin pantalla y de la salida sin sesión', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    botonDe(pagina, 'Pedidos').click();
    await harness.fixture.whenStable();
    expect(pagina.querySelector('[role="status"]')?.textContent).toContain(
      'Pedidos todavía no está disponible en el panel del trabajador',
    );

    const cuenta = await documentos.getHarness(
      MatMenuHarness.with({ selector: '.cabecera__usuario' }),
    );
    await cuenta.clickItem({ text: 'Salir' });
    await harness.fixture.whenStable();
    expect(pagina.querySelector('[role="status"]')?.textContent).toContain('No hay ninguna sesión');
  });
});
