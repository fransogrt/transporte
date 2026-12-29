import { TestBed } from '@angular/core/testing';
import { HttpRequest, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { Comunidad, Municipio, Provincia, PaginaMunicipios } from '../../../api/catalog/catalog.model';

const ANDALUCIA: Comunidad = { code: '01', name: 'Andalucía', childCount: 8, canDelete: false, deleteBlockedReason: 'tiene 8 provincias' };
const CATALUNA: Comunidad = { code: '09', name: 'Cataluña', childCount: 4, canDelete: false, deleteBlockedReason: 'tiene 4 provincias' };
const CADIZ: Provincia = { code: '11', name: 'Cádiz', communityCode: '01', zoneId: 1, capitalCode: '11012', capitalId: 12, zoneCenterId: 21, zoneCenterCode: '14021', capitalName: 'Cádiz', zoneName: 'Andalucía', childCount: 45, canDelete: false, deleteBlockedReason: 'tiene 45 municipios' };
const CORDOBA: Provincia = { code: '14', name: 'Córdoba', communityCode: '01', zoneId: 1, capitalCode: '14021', capitalId: 21, zoneCenterId: 21, zoneCenterCode: '14021', capitalName: 'Córdoba', zoneName: 'Andalucía', childCount: 77, canDelete: false, deleteBlockedReason: 'tiene 77 municipios' };

async function responder(http: HttpTestingController, url: string, cuerpo: unknown, params?: Record<string,string>): Promise<void> {
  let req: import('@angular/common/http/testing').TestRequest | undefined;
  await expect.poll(() => {
    try { req = http.expectOne((r: HttpRequest<unknown>) => r.url === url && (!params || Object.entries(params).every(([k,v]) => r.params.get(k) === v))); return true; } catch { return false; }
  }, { timeout: 10000, interval: 50 }).toBe(true);
  req!.flush(cuerpo as never);
}

describe('Integración real de resolución territorial', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [
      provideRouter([{ path: 'gestion-territorial', loadChildren: () => import('./geografia.routes').then(m => m.routes) }]),
      provideHttpClient(), provideHttpClientTesting(),
    ]});
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('con las páginas reales de provincias pide comunidad y provincias una vez cada una', async () => {
    const navegando = RouterTestingHarness.create('/gestion-territorial/01');
    await responder(http, '/api/communities/01', ANDALUCIA);
    await responder(http, '/api/provinces', [CADIZ, CORDOBA]);
    const harness = await navegando;
    await harness.fixture.whenStable();

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Provincias de Andalucía');
    expect(http.match((r: HttpRequest<unknown>) => r.url === '/api/communities/01')).toHaveLength(0);
    expect(http.match((r: HttpRequest<unknown>) => r.url === '/api/provinces')).toHaveLength(0);
  }, 10000);

  it('con las páginas reales de municipios pide comunidad y provincia una vez y luego solo la página municipal', async () => {
    const navegando = RouterTestingHarness.create('/gestion-territorial/01/11');
    await responder(http, '/api/communities/01', ANDALUCIA);
    await responder(http, '/api/provinces/11', CADIZ);
    const municipios: Municipio[] = [{ id: 12, code: '11012', name: 'Cádiz', provinceCode: '11', canDelete: false, deleteBlockedReason: 'es la capital', sameNameAndCode: false, lastCapital: false }];
    const pagina: PaginaMunicipios = { items: municipios, page: 0, size: 10, totalElements: 1 };
    await responder(http, '/api/municipalities', pagina, { provinceCode: '11', page: '0', size: '10', sort: 'code', order: 'asc' });
    const harness = await navegando;
    await harness.fixture.whenStable();

    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Municipios de Cádiz');
    expect(http.match((r: HttpRequest<unknown>) => r.url === '/api/communities/01')).toHaveLength(0);
    expect(http.match((r: HttpRequest<unknown>) => r.url === '/api/provinces/11')).toHaveLength(0);
  }, 10000);

  it('redirige una provincia incompatible al último nivel válido con el resolver real', async () => {
    const navegando = RouterTestingHarness.create('/gestion-territorial/09/11');
    await responder(http, '/api/communities/09', CATALUNA);
    await responder(http, '/api/provinces/11', CADIZ);
    await responder(http, '/api/communities/09', CATALUNA);
    await responder(http, '/api/provinces', [], { communityCode: '09' });
    const harness = await navegando;

    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/09');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toContain('Provincias');
  }, 10000);

  it('cambia parámetros y vuelve sin duplicar territorios en la navegación válida', async () => {
    const navegando = RouterTestingHarness.create('/gestion-territorial/01/11');
    await responder(http, '/api/communities/01', ANDALUCIA);
    await responder(http, '/api/provinces/11', CADIZ);
    await responder(http, '/api/municipalities', { items: [], page: 0, size: 10, totalElements: 0 }, { provinceCode: '11', page: '0', size: '10', sort: 'code', order: 'asc' });
    const harness = await navegando;

    const aCordoba = harness.navigateByUrl('/gestion-territorial/01/14');
    await responder(http, '/api/communities/01', ANDALUCIA);
    await responder(http, '/api/provinces/14', CORDOBA);
    await responder(http, '/api/municipalities', { items: [], page: 0, size: 10, totalElements: 0 }, { provinceCode: '14', page: '0', size: '10', sort: 'code', order: 'asc' });
    await aCordoba;
    const aCadiz = harness.navigateByUrl('/gestion-territorial/01/11');
    await responder(http, '/api/communities/01', ANDALUCIA);
    await responder(http, '/api/provinces/11', CADIZ);
    await responder(http, '/api/municipalities', { items: [], page: 0, size: 10, totalElements: 0 }, { provinceCode: '11', page: '0', size: '10', sort: 'code', order: 'asc' });
    await aCadiz;

    expect(TestBed.inject(Router).url).toBe('/gestion-territorial/01/11');
  }, 10000);
});
