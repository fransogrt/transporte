import { Component, TemplateRef, computed, signal, viewChild } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSelectHarness } from '@angular/material/select/testing';

import { ColumnaTabla, OrdenTabla, PaginaTabla, PlantillaColumna, Tabla } from './tabla';

interface FilaPrueba {
  id: string;
  nombre: string;
  total: number;
}

@Component({
  imports: [Tabla],
  template: `
    <ng-template #acciones let-fila>
      <button type="button" (click)="elegida.set(fila.id)">Elegir {{ fila.nombre }}</button>
    </ng-template>

    <ng-template #enlace let-fila>
      <a href="/detalles/{{ fila.id }}">{{ fila.nombre }}</a>
    </ng-template>

    <tl-tabla
      [columnas]="columnas()"
      [filas]="filas()"
      etiqueta="Filas de prueba"
      mensajeVacio="Sin filas."
      [rastrear]="porId"
      [plantillaAcciones]="plantillaAcciones()"
      [orden]="orden()"
      (cambioOrden)="alOrdenar($event)"
      [cargando]="cargando()"
      [pagina]="pagina()"
      [tamanoPagina]="tamanoPagina"
      [total]="total()"
      (cambioPagina)="alPaginar($event)"
      [textoAccionVacio]="accionDelVacio()"
      (accionVacio)="accionesSobreElVacio.push('pedida')"
    />
  `,
})
class AnfitrionPrueba {
  readonly plantillaAcciones =
    viewChild.required<TemplateRef<PlantillaColumna<FilaPrueba>>>('acciones');
  readonly enlace = viewChild.required<TemplateRef<PlantillaColumna<FilaPrueba>>>('enlace');

  readonly columnas = computed<readonly ColumnaTabla<FilaPrueba>[]>(() => [
    {
      titulo: 'Identificador',
      valor: (fila) => fila.id,
      clase: 'c-tabla__codigo',
      clave: 'id',
      ayuda: 'Código oficial de dos dígitos.',
    },
    { titulo: 'Nombre', clave: 'nombre', plantilla: this.enlace() },
    { titulo: 'Total', valor: (fila) => String(fila.total), clave: 'total', alineacion: 'derecha' },
    { titulo: 'Solo texto', valor: () => 'fijo' },
  ]);
  readonly filas = signal<readonly FilaPrueba[]>([
    { id: '001', nombre: 'Primera', total: 3 },
    { id: '002', nombre: 'Segunda', total: 20 },
  ]);
  readonly elegida = signal('');
  readonly porId = (fila: FilaPrueba): string => fila.id;

  readonly orden = signal<OrdenTabla | null>(null);
  readonly pedidos: OrdenTabla[] = [];
  readonly cargando = signal(false);
  readonly pagina = signal<number | null>(null);
  readonly tamanoPagina = 10;
  readonly total = signal(0);
  readonly paginas: PaginaTabla[] = [];
  readonly accionDelVacio = signal<string | null>(null);
  readonly accionesSobreElVacio: string[] = [];

  alOrdenar(orden: OrdenTabla): void {
    this.pedidos.push(orden);
    this.orden.set(orden);
  }

  alPaginar(pagina: PaginaTabla): void {
    this.paginas.push(pagina);
  }
}

describe('Tabla del sistema', () => {
  let anfitrion: ComponentFixture<AnfitrionPrueba>;
  let tabla: Element;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AnfitrionPrueba] });
    anfitrion = TestBed.createComponent(AnfitrionPrueba);
    anfitrion.autoDetectChanges();
    tabla = anfitrion.nativeElement.querySelector('tl-tabla')!;
  });

  /** El texto del estado vacío, con los espacios normalizados. */
  function textoDelVacio(): string | undefined {
    return tabla.querySelector('.c-tabla__vacio')?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function cabeceras(): HTMLTableCellElement[] {
    return [...tabla.querySelectorAll('th')];
  }

  it('representa los encabezados y el valor de cada celda', () => {
    const titulos = cabeceras().map((th) => th.textContent?.trim());
    expect(titulos).toEqual(['Identificador', 'Nombre', 'Total', 'Solo texto', 'Acciones']);
    const primera = [...tabla.querySelectorAll('tbody tr')][0]!;
    expect(primera.textContent).toContain('001');
    expect(tabla.querySelector('.c-tabla__codigo')?.textContent?.trim()).toBe('001');
    expect(tabla.querySelectorAll('td')[3]?.textContent?.trim()).toBe('fijo');
  });

  it('declara la región desplazable con su nombre accesible', () => {
    const region = tabla.querySelector('.c-tabla')!;
    expect(region.getAttribute('role')).toBe('region');
    expect(region.getAttribute('aria-label')).toBe('Filas de prueba');
    expect(region.getAttribute('tabindex')).toBe('0');
    expect(region.getAttribute('aria-busy')).toBe('false');
  });

  it('añade la columna de acciones con la fila como contexto', () => {
    const boton = [...tabla.querySelectorAll('tbody button')].find(
      (candidato) => candidato.textContent?.trim() === 'Elegir Primera',
    ) as HTMLButtonElement;
    boton.click();

    expect(anfitrion.componentInstance.elegida()).toBe('001');
  });

  it('representa una plantilla de celda, por ejemplo un enlace', () => {
    const enlace = tabla.querySelector<HTMLAnchorElement>('tbody td a')!;

    expect(enlace.getAttribute('href')).toBe('/detalles/001');
    expect(enlace.textContent?.trim()).toBe('Primera');
  });

  it('alinea a la derecha la columna numérica', () => {
    const cabecera = cabeceras()[2]!;
    const celda = tabla.querySelectorAll('tbody td')[2]!;
    expect(cabecera.classList.contains('c-tabla__cabecera--derecha')).toBe(true);
    expect(celda.classList.contains('c-tabla__celda--derecha')).toBe(true);
    expect(celda.textContent?.trim()).toBe('3');
  });

  it('muestra el mensaje de vacío cuando no hay filas', () => {
    anfitrion.componentInstance.filas.set([]);
    anfitrion.detectChanges();

    expect(tabla.querySelectorAll('tbody tr').length).toBe(1);
    expect(tabla.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe('Sin filas.');
    // Sin acción indicada, el vacío solo lleva el mensaje
    expect(tabla.querySelector('.c-tabla__vacio button')).toBeNull();
  });

  it('ofrece en el vacío la acción que se le indica y avisa al pulsarla', () => {
    anfitrion.componentInstance.filas.set([]);
    anfitrion.componentInstance.accionDelVacio.set('Borrar búsqueda');
    anfitrion.detectChanges();

    const boton = tabla.querySelector<HTMLButtonElement>('.c-tabla__vacio button')!;
    expect(boton.textContent?.trim()).toBe('Borrar búsqueda');
    expect(boton.type).toBe('button');
    expect(textoDelVacio()).toBe('Sin filas. Borrar búsqueda');
    expect(anfitrion.componentInstance.accionesSobreElVacio).toEqual([]);

    boton.click();
    expect(anfitrion.componentInstance.accionesSobreElVacio).toEqual(['pedida']);

    // Con filas no hay estado vacío y la acción no aparece
    anfitrion.componentInstance.filas.set([{ id: '001', nombre: 'Primera', total: 3 }]);
    anfitrion.detectChanges();
    expect(tabla.querySelector('.c-tabla__vacio')).toBeNull();
  });

  it('ofrece cada columna con clave como ordenable y comunica el campo y el sentido', async () => {
    const [id, nombre, total, texto] = cabeceras() as [
      HTMLTableCellElement,
      HTMLTableCellElement,
      HTMLTableCellElement,
      HTMLTableCellElement,
    ];
    // Solo las columnas con clave llevan botón y estado de ordenación.
    expect(id.querySelector('button.c-tabla__orden')).not.toBeNull();
    expect(id.getAttribute('aria-sort')).toBe('none');
    expect(texto.querySelector('button')).toBeNull();
    expect(texto.getAttribute('aria-sort')).toBeNull();

    (nombre.querySelector('button.c-tabla__orden') as HTMLButtonElement).click();
    await anfitrion.whenStable();
    expect(anfitrion.componentInstance.pedidos).toEqual([{ clave: 'nombre', direccion: 'asc' }]);
    expect(cabeceras()[1]!.getAttribute('aria-sort')).toBe('ascending');
    expect(
      cabeceras()[1]!.querySelector('.c-tabla__icono')?.classList.contains('c-tabla__icono--asc'),
    ).toBe(true);

    // Pulsar de nuevo invierte el sentido; otra columna empieza en ascendente.
    (cabeceras()[1]!.querySelector('button.c-tabla__orden') as HTMLButtonElement).click();
    await anfitrion.whenStable();
    expect(anfitrion.componentInstance.pedidos[1]).toEqual({ clave: 'nombre', direccion: 'desc' });
    expect(cabeceras()[1]!.getAttribute('aria-sort')).toBe('descending');
    (cabeceras()[2]!.querySelector('button.c-tabla__orden') as HTMLButtonElement).click();
    await anfitrion.whenStable();
    expect(anfitrion.componentInstance.pedidos[2]).toEqual({ clave: 'total', direccion: 'asc' });
    expect(cabeceras()[1]!.getAttribute('aria-sort')).toBe('none');
    expect(cabeceras()[2]!.getAttribute('aria-sort')).toBe('ascending');

    // El título del encabezado sigue siendo solo el suyo: el icono no añade texto.
    expect(cabeceras()[1]!.textContent?.trim()).toBe('Nombre');
  });

  it('explica la ayuda del encabezado con un botón utilizable con ratón, teclado y táctil', async () => {
    const ayuda = cabeceras()[0]!.querySelector<HTMLButtonElement>('button.c-tabla__ayuda')!;
    // Es un botón nativo: Enter y Espacio lo activan y admite un objetivo de 24 px.
    expect(ayuda.type).toBe('button');
    expect(ayuda.getAttribute('aria-label')).toBe('Ayuda sobre Identificador');
    expect(ayuda.getAttribute('aria-expanded')).toBe('false');
    expect(ayuda.getAttribute('aria-controls')).toBeTruthy();
    expect(tabla.querySelector('.c-tabla__explicacion')).toBeNull();
    // Solo la columna con ayuda lleva el icono.
    expect(cabeceras()[1]!.querySelector('button.c-tabla__ayuda')).toBeNull();

    ayuda.click();
    await anfitrion.whenStable();
    const explicacion = tabla.querySelector<HTMLElement>('.c-tabla__explicacion')!;
    expect(explicacion.id).toBe(ayuda.getAttribute('aria-controls'));
    expect(explicacion.textContent).toContain('Código oficial de dos dígitos.');
    expect(
      cabeceras()[0]!.querySelector('button.c-tabla__ayuda')!.getAttribute('aria-expanded'),
    ).toBe('true');

    cabeceras()[0]!.querySelector<HTMLButtonElement>('button.c-tabla__ayuda')!.click();
    await anfitrion.whenStable();
    expect(tabla.querySelector('.c-tabla__explicacion')).toBeNull();
    expect(
      cabeceras()[0]!.querySelector('button.c-tabla__ayuda')!.getAttribute('aria-expanded'),
    ).toBe('false');
  });

  it('avisa de la carga sin perder las filas que ya se ven', async () => {
    const region = tabla.querySelector('.c-tabla')!;

    anfitrion.componentInstance.cargando.set(true);
    await anfitrion.whenStable();
    expect(region.getAttribute('aria-busy')).toBe('true');
    expect(tabla.querySelector('.c-tabla__carga')).not.toBeNull();
    expect(tabla.querySelectorAll('tbody tr').length).toBe(2);
    expect(tabla.textContent).not.toContain('Cargando…');

    anfitrion.componentInstance.filas.set([]);
    await anfitrion.whenStable();
    expect(tabla.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe('Cargando…');

    anfitrion.componentInstance.cargando.set(false);
    await anfitrion.whenStable();
    expect(region.getAttribute('aria-busy')).toBe('false');
    expect(tabla.querySelector('.c-tabla__carga')).toBeNull();
    expect(tabla.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe('Sin filas.');
  });

  it('mientras carga sin filas no marca ordenación ni ofrece paginador, y después los muestra', async () => {
    // Se piden orden y página, pero la lectura aún no ha llegado
    anfitrion.componentInstance.filas.set([]);
    anfitrion.componentInstance.cargando.set(true);
    anfitrion.componentInstance.orden.set({ clave: 'nombre', direccion: 'desc' });
    anfitrion.componentInstance.pagina.set(1);
    await anfitrion.whenStable();
    expect(tabla.querySelector('th .c-tabla__orden--activo')).toBeNull();
    expect(tabla.querySelector('th .c-tabla__orden svg')).toBeNull();
    // Las columnas se siguen declarando ordenables, pero sin orden vigente
    expect(cabeceras().map((th) => th.getAttribute('aria-sort'))).toEqual([
      'none',
      'none',
      'none',
      null,
      null,
    ]);
    expect(tabla.querySelector('mat-paginator')).toBeNull();

    // Llega una página vacía: la ordenación pedida se marca y el paginador cuenta
    anfitrion.componentInstance.cargando.set(false);
    anfitrion.componentInstance.total.set(0);
    await anfitrion.whenStable();
    expect(cabeceras()[1]!.getAttribute('aria-sort')).toBe('descending');
    expect(tabla.querySelector('th .c-tabla__orden svg')).not.toBeNull();
    expect(tabla.querySelector('mat-paginator')).not.toBeNull();

    // Una recarga con filas en pantalla no oculta nada
    anfitrion.componentInstance.filas.set([{ id: '001', nombre: 'Primera', total: 3 }]);
    anfitrion.componentInstance.total.set(45);
    anfitrion.componentInstance.cargando.set(true);
    await anfitrion.whenStable();
    expect(tabla.querySelector('th .c-tabla__orden svg')).not.toBeNull();
    expect(tabla.querySelector('mat-paginator')).not.toBeNull();
  });

  it('al recargar con un resultado vacío conserva el paginador y el foco del desplegable de tamaño', async () => {
    // Se lee una página vacía: el paginador aparece al terminar la lectura
    anfitrion.componentInstance.filas.set([]);
    anfitrion.componentInstance.pagina.set(1);
    anfitrion.componentInstance.cargando.set(true);
    await anfitrion.whenStable();
    expect(tabla.querySelector('mat-paginator')).toBeNull();

    anfitrion.componentInstance.cargando.set(false);
    anfitrion.componentInstance.orden.set({ clave: 'nombre', direccion: 'asc' });
    await anfitrion.whenStable();
    const paginador = tabla.querySelector('mat-paginator')!;
    const desplegable = tabla.querySelector('mat-select')!;

    // Se cambia el tamaño desde el desplegable, que deja el foco en él
    const documentos = TestbedHarnessEnvironment.documentRootLoader(anfitrion);
    const tamanos = await (
      await documentos.getChildLoader('mat-paginator')
    ).getHarness(MatSelectHarness);
    await tamanos.clickOptions({ text: '25' });
    expect(anfitrion.componentInstance.paginas).toEqual([{ pagina: 1, tamanoPagina: 25 }]);

    // La pantalla vuelve a cargar y el resultado sigue vacío
    anfitrion.componentInstance.cargando.set(true);
    await anfitrion.whenStable();
    expect(tabla.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe('Cargando…');
    // Sin filas en pantalla no se marca la ordenación mientras carga…
    expect(tabla.querySelector('th .c-tabla__orden svg')).toBeNull();
    // …pero la recarga no destruye el paginador: el desplegable conserva el foco
    expect(tabla.querySelector('mat-paginator')).toBe(paginador);
    expect(document.activeElement).toBe(desplegable);

    // Terminada la lectura, vuelve la marca de ordenación y el paginador es el mismo
    anfitrion.componentInstance.cargando.set(false);
    await anfitrion.whenStable();
    expect(tabla.querySelector('th .c-tabla__orden svg')).not.toBeNull();
    expect(tabla.querySelector('mat-paginator')).toBe(paginador);
    expect(document.activeElement).toBe(desplegable);
  });

  it('solo lleva paginador cuando se le indica y pide la página y el tamaño elegidos', async () => {
    expect(tabla.querySelector('mat-paginator')).toBeNull();

    anfitrion.componentInstance.pagina.set(1);
    anfitrion.componentInstance.total.set(45);
    await anfitrion.whenStable();
    const documentos = TestbedHarnessEnvironment.documentRootLoader(anfitrion);
    const paginador = await documentos.getHarness(MatPaginatorHarness);
    expect(await paginador.getRangeLabel()).toBe('1–10 de 45');
    expect(await paginador.getPageSize()).toBe(10);
    // El tamaño se elige entre los tamaños configurados.
    const tamanos = await (
      await documentos.getChildLoader('mat-paginator')
    ).getHarness(MatSelectHarness);
    await tamanos.open();
    expect(
      await Promise.all((await tamanos.getOptions()).map((opcion) => opcion.getText())),
    ).toEqual(['5', '10', '25', '50', '100']);

    await paginador.goToNextPage();
    expect(anfitrion.componentInstance.paginas).toEqual([{ pagina: 2, tamanoPagina: 10 }]);

    // Un tamaño nuevo reinicia la página.
    await paginador.setPageSize(25);
    expect(anfitrion.componentInstance.paginas[1]).toEqual({ pagina: 1, tamanoPagina: 25 });
  });
});
