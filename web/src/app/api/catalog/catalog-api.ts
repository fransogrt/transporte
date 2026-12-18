import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { urlApi } from '../api';
import {
  CambiosProvincia,
  Comunidad,
  ConsultaMunicipios,
  EntradaComunidad,
  EntradaMunicipio,
  EntradaProvincia,
  Municipio,
  PaginaMunicipios,
  Provincia,
  ZonaLogistica,
} from './catalog.model';

/** Consultas y mantenimiento del catálogo territorial que consume el frontend. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);

  /** Comunidades del catálogo, ordenadas por código ascendente. */
  comunidades(): Promise<Comunidad[]> {
    return firstValueFrom(this.http.get<Comunidad[]>(urlApi('communities')));
  }

  comunidad(codigo: string): Promise<Comunidad> {
    return firstValueFrom(this.http.get<Comunidad>(urlApi('communities', codigo)));
  }

  crearComunidad(entrada: EntradaComunidad): Promise<Comunidad> {
    return firstValueFrom(this.http.post<Comunidad>(urlApi('communities'), entrada));
  }

  renombrarComunidad(codigo: string, name: string): Promise<Comunidad> {
    return firstValueFrom(this.http.patch<Comunidad>(urlApi('communities', codigo), { name }));
  }

  async eliminarComunidad(codigo: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(urlApi('communities', codigo)));
  }

  /** Provincias de una comunidad, ordenadas por código ascendente. */
  provincias(codigoComunidad: string): Promise<Provincia[]> {
    const params = new HttpParams().set('communityCode', codigoComunidad);
    return firstValueFrom(this.http.get<Provincia[]>(urlApi('provinces'), { params }));
  }

  provincia(codigo: string): Promise<Provincia> {
    return firstValueFrom(this.http.get<Provincia>(urlApi('provinces', codigo)));
  }

  crearProvincia(entrada: EntradaProvincia): Promise<Provincia> {
    return firstValueFrom(this.http.post<Provincia>(urlApi('provinces'), entrada));
  }

  actualizarProvincia(codigo: string, cambios: CambiosProvincia): Promise<Provincia> {
    return firstValueFrom(this.http.patch<Provincia>(urlApi('provinces', codigo), cambios));
  }

  async eliminarProvincia(codigo: string): Promise<void> {
    await firstValueFrom(this.http.delete<void>(urlApi('provinces', codigo)));
  }

  /** Municipios de una provincia: lista completa, sin paginación ni búsqueda. */
  municipios(codigoProvincia: string): Promise<Municipio[]> {
    return firstValueFrom(
      this.http.get<Municipio[]>(urlApi('provinces', codigoProvincia, 'municipalities')),
    );
  }

  /** Una página de municipios, buscada y ordenada por el servidor. */
  paginaMunicipios(consulta: ConsultaMunicipios): Promise<PaginaMunicipios> {
    const params = new HttpParams()
      .set('provinceCode', consulta.provinceCode)
      .set('page', consulta.page)
      .set('size', consulta.size)
      .set('sort', consulta.sort)
      .set('order', consulta.order);
    const busqueda = consulta.search.trim();
    return firstValueFrom(
      this.http.get<PaginaMunicipios>(urlApi('municipalities'), {
        params: busqueda === '' ? params : params.set('search', busqueda),
      }),
    );
  }

  crearMunicipio(entrada: EntradaMunicipio): Promise<Municipio> {
    return firstValueFrom(this.http.post<Municipio>(urlApi('municipalities'), entrada));
  }

  renombrarMunicipio(codigo: string, name: string): Promise<Municipio> {
    return firstValueFrom(this.http.patch<Municipio>(urlApi('municipalities', codigo), { name }));
  }

  /**
   * Elimina un municipio. Con `ultimaCapital`, la baja es la excepcional de la
   * última capital de la provincia: el servidor retira la capital en la misma
   * transacción.
   */
  async eliminarMunicipio(codigo: string, ultimaCapital = false): Promise<void> {
    const params = ultimaCapital ? new HttpParams().set('allowLastCapital', 'true') : undefined;
    await firstValueFrom(this.http.delete<void>(urlApi('municipalities', codigo), { params }));
  }

  /** Las cuatro zonas logísticas, con su centro. */
  zonas(): Promise<ZonaLogistica[]> {
    return firstValueFrom(this.http.get<ZonaLogistica[]>(urlApi('logistic-zones')));
  }
}
