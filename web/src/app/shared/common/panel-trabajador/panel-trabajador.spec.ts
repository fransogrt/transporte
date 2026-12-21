import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PanelTrabajador } from './panel-trabajador';

@Component({
  imports: [PanelTrabajador],
  template: `
    <tl-panel-trabajador [activo]="activa()" nombreUsuario="Carmen Sanchis Ferrer">
      <p>Contenido de la pantalla</p>
    </tl-panel-trabajador>
  `,
})
class AnfitrionPrueba {
  readonly activa = signal('Gestión territorial');
}

describe('Marco del panel del trabajador', () => {
  let anfitrion: ComponentFixture<AnfitrionPrueba>;

  function crear(): Element {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    anfitrion = TestBed.createComponent(AnfitrionPrueba);
    anfitrion.detectChanges();
    return anfitrion.nativeElement;
  }

  /** Fija el ancho, el contenido y la posición de desplazamiento de la franja. */
  function darFranja(
    nav: HTMLElement,
    medida: { contenido: number; hueco: number; desplazamiento?: number },
  ): void {
    let desplazamiento = medida.desplazamiento ?? 0;
    Object.defineProperty(nav, 'scrollWidth', { value: medida.contenido, configurable: true });
    Object.defineProperty(nav, 'clientWidth', { value: medida.hueco, configurable: true });
    // Como en un navegador: no se desplaza más allá de sus extremos
    Object.defineProperty(nav, 'scrollLeft', {
      get: () => desplazamiento,
      set: (valor: number) => {
        desplazamiento = Math.max(0, Math.min(valor, medida.contenido - medida.hueco));
      },
      configurable: true,
    });
  }

  /**
   * Sitúa una sección de la franja a `izquierda` px del inicio de su contenido, como
   * la dibujaría el navegador teniendo en cuenta cuánto se ha desplazado la franja.
   */
  function situar(nav: HTMLElement, etiqueta: string, izquierda: number, ancho: number): void {
    vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue({
      left: 68,
      top: 12,
      width: 250,
      height: 44,
    } as DOMRect);
    const seccion = [...nav.querySelectorAll('.panel-trabajador__enlace')].find(
      (enlace) => enlace.textContent?.trim() === etiqueta,
    )!;
    vi.spyOn(seccion, 'getBoundingClientRect').mockImplementation(
      () =>
        ({
          left: 68 + izquierda - nav.scrollLeft,
          top: 16,
          width: ancho,
          height: 36,
        }) as DOMRect,
    );
  }

  it('ofrece «Saltar al contenido» como primer foco y lo lleva al contenido principal', () => {
    const marco = crear();

    const primeros = [...marco.querySelectorAll<HTMLElement>('a[href], button')];
    expect(primeros[0]?.classList.contains('panel-trabajador__salto')).toBe(true);
    expect(primeros[0]?.textContent?.trim()).toBe('Saltar al contenido');
    expect(primeros[0]?.getAttribute('href')).toBe('#contenido-principal');

    // El cuerpo del marco es el contenido principal de la página, el único, y
    // acoge lo proyectado; la barra lateral queda fuera
    const principal = marco.querySelector('#contenido-principal');
    expect(principal?.tagName).toBe('MAIN');
    expect(principal?.getAttribute('tabindex')).toBe('-1');
    expect(marco.querySelectorAll('main').length).toBe(1);
    expect(principal?.textContent?.trim()).toBe('Contenido de la pantalla');
    expect(principal?.contains(marco.querySelector('nav'))).toBe(false);
  });

  it('al activar el salto, el foco pasa al contenido principal sin cambiar la dirección', () => {
    const marco = crear();
    const salto = marco.querySelector<HTMLAnchorElement>('.panel-trabajador__salto')!;
    const direccion = location.href;

    salto.focus();
    salto.click();

    expect(document.activeElement).toBe(marco.querySelector('main'));
    // La aplicación declara `<base href="/">`: seguir el fragmento llevaría a la portada
    expect(location.href).toBe(direccion);
  });

  it('solo la sección con pantalla enlaza, y la activa se marca como actual', () => {
    const marco = crear();

    const enlaces = [...marco.querySelectorAll<HTMLAnchorElement>('.panel-trabajador__nav a')];
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual(['/gestion-territorial']);
    const activa = marco.querySelector('.panel-trabajador__enlace--activo');
    expect(activa?.textContent?.trim()).toBe('Gestión territorial');
    expect(activa?.getAttribute('aria-current')).toBe('page');

    const sinPantalla = [...marco.querySelectorAll<HTMLButtonElement>('button.panel-trabajador__enlace')];
    expect(sinPantalla).toHaveLength(9);
    for (const boton of sinPantalla) {
      expect(boton.classList.contains('panel-trabajador__enlace--sin-pantalla')).toBe(true);
      expect(boton.getAttribute('aria-label')).toContain('en construcción');
      expect(boton.hasAttribute('disabled')).toBe(false);
      expect(boton.hasAttribute('aria-disabled')).toBe(false);
    }
  });

  it('al llegar, desplaza la franja hasta dejar la sección activa centrada', () => {
    const marco = crear();
    const nav = marco.querySelector<HTMLElement>('.panel-trabajador__nav')!;
    // Franja de 250 px: «Gestión territorial» ocupa de 739 a 921 px de su contenido
    darFranja(nav, { contenido: 1355, hueco: 250 });
    situar(nav, 'Gestión territorial', 739, 182);
    // La sección activa se reconoce tras un render, como al llegar a la pantalla
    anfitrion.componentInstance.activa.set('Tramos');
    anfitrion.detectChanges();
    anfitrion.componentInstance.activa.set('Gestión territorial');
    anfitrion.detectChanges();

    // Centrada: 739 menos la mitad del hueco que le sobra a la pastilla, (250 − 182) / 2
    expect(nav.scrollLeft).toBe(705);
  });

  it('al cambiar de sección activa, vuelve a dejarla centrada', () => {
    const marco = crear();
    const nav = marco.querySelector<HTMLElement>('.panel-trabajador__nav')!;
    darFranja(nav, { contenido: 1355, hueco: 250 });
    situar(nav, 'Gestión territorial', 739, 182);
    anfitrion.componentInstance.activa.set('');
    anfitrion.detectChanges();
    anfitrion.componentInstance.activa.set('Gestión territorial');
    anfitrion.detectChanges();
    expect(nav.scrollLeft).toBe(705);

    // La franja se había desplazado hasta el final; al volver a marcarse la sección,
    // la pastilla vuelve al centro aunque ya estuviera a la vista
    darFranja(nav, { contenido: 1355, hueco: 250, desplazamiento: 1105 });
    anfitrion.componentInstance.activa.set('');
    anfitrion.detectChanges();
    anfitrion.componentInstance.activa.set('Gestión territorial');
    anfitrion.detectChanges();

    expect(nav.scrollLeft).toBe(705);
  });

  it('vuelve a centrar la sección activa cuando cambia el ancho de la franja', () => {
    let avisar: (() => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          avisar = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const marco = crear();
    vi.unstubAllGlobals();
    const nav = marco.querySelector<HTMLElement>('.panel-trabajador__nav')!;
    expect(avisar).toBeDefined();
    // Al llegar la barra lateral mostraba todas las secciones: nada que centrar
    darFranja(nav, { contenido: 1355, hueco: 250 });
    situar(nav, 'Gestión territorial', 739, 182);
    expect(nav.scrollLeft).toBe(0);

    // La ventana se estrecha y la barra pasa a franja: la pastilla vuelve al centro
    avisar!();
    expect(nav.scrollLeft).toBe(705);

    // La persona desplaza la franja hasta el final y la ventana cambia de ancho otra vez
    darFranja(nav, { contenido: 1355, hueco: 250, desplazamiento: 1105 });
    avisar!();
    expect(nav.scrollLeft).toBe(705);
  });

  it('funde solo el borde de la franja que esconde secciones', async () => {
    const marco = crear();
    const nav = marco.querySelector<HTMLElement>('.panel-trabajador__nav')!;
    const clases = () => nav.className;
    // La barra lateral entera muestra todas las secciones: ningún borde esconde nada
    expect(clases()).not.toContain('esconde');

    darFranja(nav, { contenido: 1355, hueco: 250, desplazamiento: 0 });
    nav.dispatchEvent(new Event('scroll'));
    await anfitrion.whenStable();
    expect(clases()).toContain('panel-trabajador__nav--esconde-despues');
    expect(clases()).not.toContain('panel-trabajador__nav--esconde-antes');

    darFranja(nav, { contenido: 1355, hueco: 250, desplazamiento: 705 });
    nav.dispatchEvent(new Event('scroll'));
    await anfitrion.whenStable();
    expect(clases()).toContain('panel-trabajador__nav--esconde-antes');
    expect(clases()).toContain('panel-trabajador__nav--esconde-despues');

    darFranja(nav, { contenido: 1355, hueco: 250, desplazamiento: 1105 });
    nav.dispatchEvent(new Event('scroll'));
    await anfitrion.whenStable();
    expect(clases()).toContain('panel-trabajador__nav--esconde-antes');
    expect(clases()).not.toContain('panel-trabajador__nav--esconde-despues');
  });
});
