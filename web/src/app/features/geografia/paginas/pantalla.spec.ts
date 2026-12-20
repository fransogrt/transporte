import { Component, ElementRef, inject, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FocoDelListado, filaQueRecogeElFoco } from './pantalla';

/** Las acciones que cada fila tiene disponibles. */
type Acciones = 'ambas' | 'solo-editar' | 'solo-eliminar' | 'ninguna';

/** El listado de la pantalla de prueba: solo hace de región enfocable. */
@Component({
  selector: 'tl-tabla',
  template: '<ng-content />',
})
class TablaDePrueba {}

/**
 * Una pantalla con la estructura que `FocoDelListado` recorre: el botón de alta
 * en la cabecera, el listado con su región y, en cada fila, «Editar» y «Eliminar».
 */
@Component({
  imports: [TablaDePrueba],
  template: `
    <div class="l-gestion__cabecera">
      <button type="button" [disabled]="sinAlta()">Nuevo</button>
    </div>
    <tl-tabla>
      <div role="region" tabindex="0">
        <table>
          <tbody>
            @for (fila of filas(); track $index) {
              <tr>
                <td>
                  <div class="l-gestion__acciones">
                    <button
                      type="button"
                      [disabled]="fila === 'solo-eliminar' || fila === 'ninguna'"
                    >
                      Editar
                    </button>
                    <button type="button" [disabled]="fila === 'solo-editar' || fila === 'ninguna'">
                      Eliminar
                    </button>
                  </div>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </tl-tabla>
  `,
})
class PantallaDePrueba {
  readonly filas = signal<readonly Acciones[]>([]);
  readonly sinAlta = signal(false);
  readonly foco = new FocoDelListado();
  private readonly elemento = inject<ElementRef<HTMLElement>>(ElementRef);

  pantalla(): HTMLElement {
    return this.elemento.nativeElement;
  }
}

describe('Foco tras eliminar una fila del listado', () => {
  it('lo recoge la fila que pasa a ocupar el lugar de la eliminada', () => {
    expect(filaQueRecogeElFoco(0, 4)).toBe(0);
    expect(filaQueRecogeElFoco(2, 4)).toBe(2);
  });

  it('si la eliminada era la última, lo recoge la anterior', () => {
    expect(filaQueRecogeElFoco(4, 4)).toBe(3);
  });

  it('si no queda ninguna, no hay fila que lo recoja', () => {
    expect(filaQueRecogeElFoco(0, 0)).toBe(-1);
  });
});

describe('FocoDelListado', () => {
  let fixture: ComponentFixture<PantallaDePrueba>;
  let pantalla: HTMLElement;

  /** El botón de una fila con el texto dado. */
  function accion(fila: number, texto: string): HTMLButtonElement {
    return [
      ...pantalla.querySelectorAll('tbody tr')[fila]!.querySelectorAll<HTMLButtonElement>('button'),
    ].find((boton) => boton.textContent?.trim() === texto)!;
  }

  /** Elimina la fila de una posición y deja que la pantalla se repinte. */
  async function trasEliminar(posicion: number, restantes: number): Promise<void> {
    fixture.componentInstance.foco.trasEliminar(posicion, restantes);
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(PantallaDePrueba);
    await fixture.whenStable();
    pantalla = fixture.nativeElement;
  });

  it('lleva el foco a «Editar» de la fila que ocupa el lugar de la eliminada', async () => {
    fixture.componentInstance.filas.set(['ambas', 'ambas']);
    fixture.detectChanges();

    await trasEliminar(0, 1);
    expect(document.activeElement).toBe(accion(0, 'Editar'));
  });

  it('salta «Eliminar» cuando está deshabilitada: el foco va a «Editar» de esa fila', async () => {
    // Una fila que el servidor no deja eliminar, como una comunidad con provincias
    fixture.componentInstance.filas.set(['solo-editar']);
    fixture.detectChanges();
    expect(accion(0, 'Eliminar').disabled).toBe(true);

    await trasEliminar(0, 1);
    expect(document.activeElement).toBe(accion(0, 'Editar'));
  });

  it('si la primera acción está deshabilitada, recibe el foco la siguiente disponible', async () => {
    fixture.componentInstance.filas.set(['solo-eliminar']);
    fixture.detectChanges();

    await trasEliminar(0, 1);
    expect(document.activeElement).toBe(accion(0, 'Eliminar'));
  });

  it('si ninguna acción de la fila está disponible, el foco va al botón de alta', async () => {
    fixture.componentInstance.filas.set(['ninguna']);
    fixture.detectChanges();

    await trasEliminar(0, 1);
    expect(document.activeElement).toBe(pantalla.querySelector('.l-gestion__cabecera button'));
  });

  it('sin filas que recojan el foco, va al botón de alta y, con el alta deshabilitado, al listado', async () => {
    fixture.componentInstance.filas.set([]);
    fixture.detectChanges();
    await trasEliminar(0, 0);
    expect(document.activeElement).toBe(pantalla.querySelector('.l-gestion__cabecera button'));

    fixture.componentInstance.sinAlta.set(true);
    fixture.detectChanges();
    await trasEliminar(0, 0);
    expect(document.activeElement).toBe(pantalla.querySelector('[role="region"]'));
  });
});
