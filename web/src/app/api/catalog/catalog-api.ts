import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';

import { urlApi } from '../api';
import { Comunidad, Municipio, Provincia } from './catalog.model';

/** Consultas de lectura del catálogo territorial que consume el frontend. */
@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly http = inject(HttpClient);

  /** Comunidades del catálogo, ordenadas por código ascendente. */
  comunidades(): Promise<Comunidad[]> {
    return firstValueFrom(this.http.get<Comunidad[]>(urlApi('communities')));
  }

  /** Provincias de una comunidad, ordenadas por código ascendente. */
  provincias(codigoComunidad: string): Promise<Provincia[]> {
    const params = new HttpParams().set('communityCode', codigoComunidad);
    return firstValueFrom(this.http.get<Provincia[]>(urlApi('provinces'), { params }));
  }

  /** Municipios de una provincia: lista completa, sin paginación ni búsqueda. */
  municipios(codigoProvincia: string): Promise<Municipio[]> {
    return firstValueFrom(
      this.http.get<Municipio[]>(urlApi('provinces', codigoProvincia, 'municipalities')),
    );
  }
}
