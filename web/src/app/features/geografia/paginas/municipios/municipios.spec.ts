import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { routes } from '../../../../app.routes';
import { MUNICIPIOS_EJEMPLO } from './datos-ejemplo';

/** Secciones de la barra lateral del panel que todavía no tienen pantalla. */
const SECCIONES_SIN_PANTALLA = [
  'Pedidos',
  'Expediciones',
  'Clientes',
  'Trabajadores',
  'Tarifas',
  'Tramos',
  'Facturas Recibidas',
  'Cuentas',
  'Mi usuario',
] as const;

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

  it('muestra el panel del trabajador con su barra lateral y el listado de ejemplo', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;

    expect(pagina.querySelector('header.cabecera--portal')).toBeNull();
    expect(pagina.querySelector('aside.panel-trabajador__lateral')).not.toBeNull();
    expect(pagina.querySelector('h1')).toBeNull();
    expect(pagina.querySelector('h2')?.textContent?.trim()).toBe('Municipios del catálogo');

    const secciones = [
      ...pagina.querySelectorAll('.panel-trabajador__nav a, .panel-trabajador__nav button'),
    ].map((elemento) => elemento.textContent?.trim());
    expect(secciones).toEqual([
      'Pedidos',
      'Expediciones',
      'Clientes',
      'Trabajadores',
      'Tarifas',
      'Tramos',
      'Provincias',
      'Facturas Recibidas',
      'Cuentas',
      'Mi usuario',
    ]);
    const activa = pagina.querySelector('.panel-trabajador__enlace--activo');
    expect(activa?.textContent?.trim()).toBe('Provincias');
    expect(activa?.getAttribute('aria-current')).toBe('page');

    // Los rótulos agrupan las secciones sin alterar su orden ni su texto
    expect(
      [...pagina.querySelectorAll('.panel-trabajador__rotulo')].map((elemento) =>
        elemento.textContent?.trim(),
      ),
    ).toEqual(['Operación', 'Catálogo', 'Administración', 'Mi cuenta']);
    // Cada sección lleva un icono de trazo, oculto a los lectores de pantalla
    const enlaces = [...pagina.querySelectorAll('.panel-trabajador__enlace')];
    expect(enlaces).toHaveLength(secciones.length);
    for (const seccion of enlaces) {
      const trazo = seccion.querySelector(':scope > svg[aria-hidden="true"] path');
      expect(trazo?.getAttribute('d')).toBeTruthy();
    }

    expect(pagina.querySelector('.panel-trabajador__marca img')?.getAttribute('src')).toBe(
      'identidad/isotipo-tl-blanco.png',
    );
    // El isotipo es decorativo: la marca la dice el nombre que lleva al lado
    expect(pagina.querySelector('.panel-trabajador__marca img')?.getAttribute('alt')).toBe('');
    expect(pagina.querySelector('.panel-trabajador__nombre')?.textContent?.trim()).toBe(
      'Transportes Levante',
    );
    expect(pagina.querySelector('.panel-trabajador__area')?.textContent?.trim()).toBe(
      'Panel del trabajador',
    );
    expect(pagina.querySelector('.panel-trabajador__usuario-nombre')?.textContent?.trim()).toBe(
      'Carmen Sanchis Ferrer',
    );
    // El bloque de trabajador identifica con el nombre; no muestra el correo
    const usuario = pagina.querySelector('.panel-trabajador__usuario')!;
    expect(usuario.textContent).not.toContain('@');
    // La salida es un botón de solo icono: su icono y su nombre accesible la identifican
    const salir = pagina.querySelector<HTMLButtonElement>('.panel-trabajador__salir')!;
    expect(salir.textContent?.trim()).toBe('');
    expect(salir.querySelector(':scope > svg[aria-hidden="true"] path')).not.toBeNull();
    expect(salir.getAttribute('aria-label')).toBe('Salir');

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

    // Los tres campos son hijos directos del formulario que los ordena en columna
    const formulario = document.querySelector<HTMLFormElement>(
      'mat-dialog-container form.dialogo-municipio__formulario',
    )!;
    expect([...formulario.children].map((hijo) => hijo.tagName)).toEqual([
      'MAT-FORM-FIELD',
      'MAT-FORM-FIELD',
      'MAT-FORM-FIELD',
      'DIV',
    ]);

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

  it('abre el diálogo de en construcción con cada sección sin pantalla', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    for (const seccion of SECCIONES_SIN_PANTALLA) {
      const boton = botonDe(pagina, seccion);
      boton.focus();
      boton.click();

      const dialogo = await documentos.getHarness(MatDialogHarness);
      // El título es el nombre accesible del diálogo, se ve y nombra la sección
      expect(await dialogo.getAriaLabel()).toBe(`«${seccion}» está en construcción`);
      expect(await dialogo.getText()).toContain(`«${seccion}» está en construcción`);
      expect(await dialogo.getText()).toContain(
        'Esta sección todavía no está disponible en el panel del trabajador.',
      );
      // Abierto el diálogo, no queda ningún aviso en línea en el documento
      expect(document.querySelector('[role="status"]')).toBeNull();
      // El diálogo toma el foco y, al cerrarse, lo devuelve a la sección pulsada
      const contenedor = document.querySelector('mat-dialog-container');
      await expect.poll(() => document.activeElement).toBe(contenedor);

      await dialogo.close();
      await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
      await expect.poll(() => document.activeElement).toBe(boton);
    }

    // Cerrado, tampoco queda aviso en línea y la pantalla no cambia
    expect(document.querySelector('[role="status"]')).toBeNull();
    expect(TestBed.inject(Router).url).toBe('/geografia/municipios');
  });

  it('cierra el diálogo de en construcción con su botón, la cruz, Escape y un clic fuera', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);
    const abrir = async () => {
      botonDe(pagina, 'Pedidos').click();
      await documentos.getHarness(MatDialogHarness);
      expect(document.querySelector('[role="status"]')).toBeNull();
    };
    const cerrado = () => expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);

    await abrir();
    const entender = await documentos.getHarness(MatButtonHarness.with({ text: 'Entendido' }));
    await entender.click();
    await cerrado();

    await abrir();
    // La cruz del marco común cierra el diálogo igual que su botón
    const cruz = document.querySelector<HTMLButtonElement>(
      'mat-dialog-container button[aria-label="Cerrar"]',
    )!;
    cruz.click();
    await cerrado();

    await abrir();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }));
    await cerrado();

    await abrir();
    document.querySelector<HTMLElement>('.cdk-overlay-backdrop')!.click();
    await cerrado();

    expect(TestBed.inject(Router).url).toBe('/geografia/municipios');
    expect(document.querySelector('[role="status"]')).toBeNull();
  });

  it('explica en el mismo diálogo que «Salir» no tiene sesión que cerrar', async () => {
    const harness = await RouterTestingHarness.create('/geografia/municipios');
    const pagina = harness.routeNativeElement!;
    const documentos = TestbedHarnessEnvironment.documentRootLoader(harness.fixture);

    const salir = pagina.querySelector<HTMLButtonElement>('.panel-trabajador__salir')!;
    salir.focus();
    salir.click();

    const dialogo = await documentos.getHarness(MatDialogHarness);
    expect(await dialogo.getAriaLabel()).toBe('Salir no está disponible');
    expect(await dialogo.getText()).toContain(
      'No hay ninguna sesión iniciada; todavía no es posible cerrar sesión.',
    );
    // Abierto el diálogo, no queda ningún aviso en línea en el documento
    expect(document.querySelector('[role="status"]')).toBeNull();
    await dialogo.close();
    await expect.poll(() => documentos.hasHarness(MatDialogHarness)).toBe(false);
    await expect.poll(() => document.activeElement).toBe(salir);

    expect(TestBed.inject(Router).url).toBe('/geografia/municipios');
    expect(document.querySelector('[role="status"]')).toBeNull();
  });
});
