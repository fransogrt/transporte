import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { PanelTrabajador } from './panel-trabajador';

@Component({
  imports: [PanelTrabajador],
  template: `
    <tl-panel-trabajador activo="Gestión territorial" nombreUsuario="Carmen Sanchis Ferrer">
      <p>Contenido de la pantalla</p>
    </tl-panel-trabajador>
  `,
})
class AnfitrionPrueba {}

describe('Marco del panel del trabajador', () => {
  function crear(): Element {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const anfitrion = TestBed.createComponent(AnfitrionPrueba);
    anfitrion.detectChanges();
    return anfitrion.nativeElement;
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
  });
});
