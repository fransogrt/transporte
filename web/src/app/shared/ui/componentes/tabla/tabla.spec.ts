import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ColumnaTabla, PlantillaColumna, Tabla } from './tabla';

interface FilaPrueba {
  id: string;
  nombre: string;
}

@Component({
  imports: [Tabla],
  template: `
    <ng-template #acciones let-fila>
      <button type="button" (click)="elegida.set(fila.id)">Elegir {{ fila.nombre }}</button>
    </ng-template>

    <mlt-tabla
      [columnas]="columnas"
      [filas]="filas()"
      etiqueta="Filas de prueba"
      mensajeVacio="Sin filas."
      [rastrear]="porId"
      [plantillaAcciones]="acciones"
    />
  `,
})
class AnfitrionPrueba {
  readonly columnas: readonly ColumnaTabla<FilaPrueba>[] = [
    { titulo: 'Identificador', valor: (fila) => fila.id, clase: 'c-tabla__codigo' },
    { titulo: 'Nombre', valor: (fila) => fila.nombre },
  ];
  readonly filas = signal<readonly FilaPrueba[]>([
    { id: '001', nombre: 'Primera' },
    { id: '002', nombre: 'Segunda' },
  ]);
  readonly elegida = signal('');
  readonly porId = (fila: FilaPrueba) => fila.id;
}

describe('Tabla del sistema', () => {
  let anfitrion: ComponentFixture<AnfitrionPrueba>;

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [AnfitrionPrueba] });
    anfitrion = TestBed.createComponent(AnfitrionPrueba);
    anfitrion.autoDetectChanges();
  });

  it('representa los encabezados y el valor de cada celda', () => {
    const tabla = anfitrion.nativeElement.querySelector('mlt-tabla')!;

    const titulos = [...tabla.querySelectorAll('th')].map((th) => th.textContent?.trim());
    expect(titulos).toEqual(['Identificador', 'Nombre', 'Acciones']);
    const primera = [...tabla.querySelectorAll('tbody tr')][0]!;
    expect(primera.textContent).toContain('001');
    expect(primera.textContent).toContain('Primera');
    expect(tabla.querySelector('.c-tabla__codigo')?.textContent?.trim()).toBe('001');
  });

  it('declara la región desplazable con su nombre accesible', () => {
    const region = anfitrion.nativeElement.querySelector('.c-tabla')!;
    expect(region.getAttribute('role')).toBe('region');
    expect(region.getAttribute('aria-label')).toBe('Filas de prueba');
    expect(region.getAttribute('tabindex')).toBe('0');
  });

  it('añade la columna de acciones con la fila como contexto', () => {
    const tabla = anfitrion.nativeElement.querySelector('mlt-tabla')!;
    const boton = [...tabla.querySelectorAll('tbody button')][0] as HTMLButtonElement;
    boton.click();

    expect(anfitrion.componentInstance.elegida()).toBe('001');
  });

  it('muestra el mensaje de vacío cuando no hay filas', () => {
    anfitrion.componentInstance.filas.set([]);
    anfitrion.detectChanges();
    const tabla = anfitrion.nativeElement.querySelector('mlt-tabla')!;

    expect(tabla.querySelector('tbody tr')).not.toBeNull();
    expect(tabla.querySelector('.c-tabla__vacio')?.textContent?.trim()).toBe('Sin filas.');
    expect(tabla.querySelectorAll('tbody tr').length).toBe(1);
  });
});
