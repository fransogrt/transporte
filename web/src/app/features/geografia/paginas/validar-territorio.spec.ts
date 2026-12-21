import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatSnackBarHarness } from '@angular/material/snack-bar/testing';
import { convertToParamMap, provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { CatalogApi } from '../../../api/catalog/catalog-api';
import { Comunidad, Provincia } from '../../../api/catalog/catalog.model';
import { resolverTerritorio } from './validar-territorio';

// Componentes de pega: la guarda decide antes de que la pantalla llegue a abrirse
@Component({ template: '<p>comunidades</p>', host: { 'data-prueba': 'comunidades' } })
class ComunidadesFalsa {}

@Component({ template: '<p>provincias</p>', host: { 'data-prueba': 'provincias' } })
class ProvinciasFalsa {}

@Component({ template: '<p>municipios</p>', host: { 'data-prueba': 'municipios' } })
class MunicipiosFalsa {}

const ANDALUCIA: Comunidad = {
  code: '01',
  name: 'Andalucía',
  childCount: 8,
  canDelete: false,
  deleteBlockedReason: 'tiene 8 provincias',
};

const CATALUNA: Comunidad = {
  code: '09',
  name: 'Cataluña',
  childCount: 4,
  canDelete: false,
  deleteBlockedReason: 'tiene 4 provincias',
};

const CADIZ: Provincia = {
  code: '11',
  name: 'Cádiz',
  communityCode: '01',
  zoneId: 1,
  capitalCode: '11012',
  capitalId: 12,
  zoneCenterId: 21,
  zoneCenterCode: '14021',
  capitalName: 'Cádiz',
  zoneName: 'Andalucía',
  childCount: 44,
  canDelete: false,
  deleteBlockedReason: 'tiene 44 municipios',
};

describe('Validación de las rutas territoriales', () => {
  const catalogo = { comunidad: vi.fn(), provincia: vi.fn() };

  beforeEach(() => {
    catalogo.comunidad.mockReset().mockResolvedValue(ANDALUCIA);
    catalogo.provincia.mockReset().mockResolvedValue(CADIZ);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'gestion-territorial', component: ComunidadesFalsa },
          {
            path: 'gestion-territorial/:codigoComunidad',
            resolve: { territorio: resolverTerritorio },
            component: ProvinciasFalsa,
          },
          {
            path: 'gestion-territorial/:codigoComunidad/:codigoProvincia',
            resolve: { territorio: resolverTerritorio },
            component: MunicipiosFalsa,
          },
        ]),
        { provide: CatalogApi, useValue: catalogo },
      ],
    });
  });

  afterEach(() => {
    TestBed.inject(MatSnackBar).dismiss();
  });

  async function textoDelAviso(harness: RouterTestingHarness): Promise<string> {
    const avisos = await TestbedHarnessEnvironment.documentRootLoader(
      harness.fixture,
    ).getAllHarnesses(MatSnackBarHarness);
    return (await avisos[avisos.length - 1]!.host()).text();
  }

  it('el resolver de provincias entrega la comunidad resuelta y pide una sola vez', () => {
    const valor = TestBed.runInInjectionContext(() =>
      resolverTerritorio(
        { paramMap: convertToParamMap({ codigoComunidad: '01' }) } as never,
        {} as never,
      ),
    );
    return Promise.resolve(valor).then((resultado) => {
      expect(resultado).toMatchObject({ comunidad: ANDALUCIA, provincia: null });
      expect(catalogo.comunidad).toHaveBeenCalledTimes(1);
    });
  });

  it('el resolver de municipios entrega ambos territorios pidiendo cada uno una vez', () => {
    const valor = TestBed.runInInjectionContext(() =>
      resolverTerritorio(
        {
          paramMap: convertToParamMap({ codigoComunidad: '01', codigoProvincia: '11' }),
        } as never,
        {} as never,
      ),
    );
    return Promise.resolve(valor).then((resultado) => {
      expect(resultado).toMatchObject({ comunidad: ANDALUCIA, provincia: CADIZ });
      expect(catalogo.comunidad).toHaveBeenCalledTimes(1);
      expect(catalogo.provincia).toHaveBeenCalledTimes(1);
    });
  });

  it('deja pasar a las provincias de una comunidad que existe', async () => {
    const harness = await RouterTestingHarness.create('/gestion-territorial/01');

    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/01');
    expect(harness.routeNativeElement?.textContent).toContain('provincias');
    expect(catalogo.comunidad).toHaveBeenCalledTimes(1);
    expect(catalogo.comunidad).toHaveBeenCalledWith('01');
    expect(catalogo.provincia).not.toHaveBeenCalled();
  });

  it('deja pasar a los municipios cuando la provincia pertenece a la comunidad', async () => {
    const harness = await RouterTestingHarness.create('/gestion-territorial/01/11');

    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/01/11');
    expect(harness.routeNativeElement?.textContent).toContain('municipios');
    expect(catalogo.comunidad).toHaveBeenCalledTimes(1);
    expect(catalogo.provincia).toHaveBeenCalledTimes(1);
    expect(catalogo.provincia).toHaveBeenCalledWith('11');
  });

  it('vuelve a comunidades con un aviso cuando la comunidad no existe', async () => {
    catalogo.comunidad.mockRejectedValue(new Error('404'));
    const harness = await RouterTestingHarness.create('/gestion-territorial/99');

    expect(TestBed.inject(Router).url).toBe('/gestion-territorial');
    expect(harness.routeNativeElement?.textContent).toContain('comunidades');
    expect(await textoDelAviso(harness)).toContain(
      'La comunidad «99» no existe o no está disponible.',
    );
  });

  it('vuelve al último nivel válido cuando el código no tiene formato de territorio', async () => {
    catalogo.comunidad.mockRejectedValue(new Error('400'));
    const harness = await RouterTestingHarness.create('/gestion-territorial/1/11');

    // Ni la comunidad ni su provincia se abren, y la provincia ni se consulta
    expect(TestBed.inject(Router).url).toBe('/gestion-territorial');
    expect(await textoDelAviso(harness)).toContain(
      'La comunidad «1» no existe o no está disponible.',
    );
    expect(catalogo.provincia).not.toHaveBeenCalled();
  });

  it('vuelve a las provincias de la comunidad cuando la provincia no existe', async () => {
    catalogo.provincia.mockRejectedValue(new Error('404'));
    const harness = await RouterTestingHarness.create('/gestion-territorial/01/99');

    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/01');
    expect(harness.routeNativeElement?.textContent).toContain('provincias');
    expect(await textoDelAviso(harness)).toContain(
      'La provincia «99» no existe o no está disponible.',
    );
  });

  it('vuelve a las provincias de la comunidad cuando la provincia es de otra comunidad', async () => {
    catalogo.comunidad.mockResolvedValue(CATALUNA);
    const harness = await RouterTestingHarness.create('/gestion-territorial/09/11');

    // El último nivel válido es Cataluña: a sus provincias, no a las de Andalucía
    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/09');
    expect(await textoDelAviso(harness)).toContain(
      'La provincia «Cádiz» no pertenece a «Cataluña».',
    );
  });
});
