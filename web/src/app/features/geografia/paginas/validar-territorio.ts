import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router } from '@angular/router';

import { CatalogApi } from '../../../api/catalog/catalog-api';
import { Comunidad, Provincia } from '../../../api/catalog/catalog.model';
import { NotificacionService } from '../../../shared/ui/dialogos/notificacion/notificacion-service';

/** Raíz de las pantallas de gestión territorial. */
export const RUTA_GESTION_TERRITORIAL = '/gestion-territorial';

export interface TerritorioResuelto {
  readonly comunidad: Comunidad;
  readonly provincia: Provincia | null;
}

async function resolver(
  catalogo: CatalogApi,
  router: Router,
  notificaciones: NotificacionService,
  codigoComunidad: string,
  codigoProvincia: string | null,
): Promise<TerritorioResuelto | RedirectCommand> {
  let comunidad: Comunidad;
  try {
    comunidad = await catalogo.comunidad(codigoComunidad);
  } catch {
    notificaciones.advertencia(`La comunidad «${codigoComunidad}» no existe o no está disponible.`);
    return new RedirectCommand(router.createUrlTree([RUTA_GESTION_TERRITORIAL]));
  }

  if (codigoProvincia === null) {
    return { comunidad, provincia: null };
  }

  let provincia: Provincia;
  try {
    provincia = await catalogo.provincia(codigoProvincia);
  } catch {
    notificaciones.advertencia(`La provincia «${codigoProvincia}» no existe o no está disponible.`);
    return new RedirectCommand(router.createUrlTree([RUTA_GESTION_TERRITORIAL, codigoComunidad]));
  }

  if (provincia.communityCode !== comunidad.code) {
    notificaciones.advertencia(
      `La provincia «${provincia.name}» no pertenece a «${comunidad.name}».`,
    );
    return new RedirectCommand(router.createUrlTree([RUTA_GESTION_TERRITORIAL, codigoComunidad]));
  }

  return { comunidad, provincia };
}

/** Resolución única del territorio que recibe además la pantalla activa. */
export const resolverTerritorio: ResolveFn<TerritorioResuelto | RedirectCommand> = (route) =>
  resolver(
    inject(CatalogApi),
    inject(Router),
    inject(NotificacionService),
    route.paramMap.get('codigoComunidad') ?? '',
    route.paramMap.get('codigoProvincia'),
  );
