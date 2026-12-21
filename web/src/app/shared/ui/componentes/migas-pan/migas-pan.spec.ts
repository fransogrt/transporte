import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { MigaPan, MigasPan } from './migas-pan';

@Component({
  imports: [MigasPan],
  template: `<tl-migas-pan [migas]="migas" etiqueta="Gestión territorial" />`,
})
class AnfitrionPrueba {
  migas: readonly MigaPan[] = [
    { etiqueta: 'Comunidades autónomas', ruta: '/gestion-territorial' },
    { etiqueta: 'Provincias de Andalucía', ruta: '/gestion-territorial/01' },
    // La actual no enlaza aunque traiga ruta
    { etiqueta: 'Municipios de Cádiz', ruta: '/gestion-territorial/01/11' },
  ];
}

describe('Migas de pan', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('enlaza los niveles anteriores y marca la actual sin enlace', () => {
    const fixture = TestBed.createComponent(AnfitrionPrueba);
    fixture.detectChanges();
    const nav = fixture.nativeElement.querySelector('tl-migas-pan nav')!;

    expect(nav.getAttribute('aria-label')).toBe('Gestión territorial');
    const enlaces = [...nav.querySelectorAll('a')];
    // Enlaces reales: se pueden abrir en una pestaña nueva
    expect(enlaces.map((enlace) => enlace.getAttribute('href'))).toEqual([
      '/gestion-territorial',
      '/gestion-territorial/01',
    ]);
    expect(enlaces.map((enlace) => enlace.textContent?.trim())).toEqual([
      'Comunidades autónomas',
      'Provincias de Andalucía',
    ]);
    const actual = nav.querySelector('[aria-current="page"]')!;
    expect(actual.textContent?.trim()).toBe('Municipios de Cádiz');
    expect(actual.querySelector('a')).toBeNull();
    expect(nav.querySelectorAll('li').length).toBe(3);
  });

  it('deja una sola miga sin separadores ni enlaces', () => {
    const fixture = TestBed.createComponent(AnfitrionPrueba);
    fixture.componentInstance.migas = [{ etiqueta: 'Gestión territorial' }];
    fixture.detectChanges();
    const nav = fixture.nativeElement.querySelector('tl-migas-pan nav')!;

    expect(nav.querySelectorAll('a').length).toBe(0);
    expect(nav.querySelectorAll('li').length).toBe(1);
    expect(nav.textContent?.trim()).toBe('Gestión territorial');
  });
});
