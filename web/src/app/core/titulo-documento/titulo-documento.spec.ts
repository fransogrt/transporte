import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Routes, TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { NOMBRE_APLICACION, TituloDocumento, tituloDeLaPestana } from './titulo-documento';

@Component({ template: '<p>Pantalla de prueba</p>' })
class PantallaPrueba {}

const RUTAS: Routes = [
  { path: 'sin-titulo', component: PantallaPrueba },
  { path: 'provincias', component: PantallaPrueba, title: 'Provincias' },
];

describe('Título de la pestaña', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter(RUTAS), { provide: TitleStrategy, useExisting: TituloDocumento }],
    });
  });

  it('compone el título de una pantalla con el nombre de la aplicación', () => {
    expect(tituloDeLaPestana('Provincias de Andalucía')).toBe(
      'Provincias de Andalucía · Transportes Levante',
    );
  });

  it('pone en la pestaña el título de la ruta seguido del nombre de la aplicación', async () => {
    await RouterTestingHarness.create('/provincias');

    expect(document.title).toBe('Provincias · Transportes Levante');
  });

  it('deja solo el nombre de la aplicación en las rutas sin título', async () => {
    const harness = await RouterTestingHarness.create('/provincias');

    await harness.navigateByUrl('/sin-titulo');

    expect(document.title).toBe(NOMBRE_APLICACION);
  });
});
