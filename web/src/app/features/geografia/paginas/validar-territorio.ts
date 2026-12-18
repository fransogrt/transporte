import { inject } from '@angular/core';
import { CanActivateFn, Router, UrlTree } from '@angular/router';

import { CatalogApi } from '../../../api/catalog/catalog-api';
import { Comunidad, Provincia } from '../../../api/catalog/catalog.model';
import { NotificacionService } from '../../../shared/ui/dialogos/notificacion/notificacion-service';

/** Raíz de las pantallas de gestión territorial. */
export const RUTA_GESTION_TERRITORIAL = '/gestion-territorial';

/**
 * Comprueba que los códigos de la ruta existen y se corresponden: la provincia
 * debe pertenecer a la comunidad de la ruta. Una ruta inválida avisa y vuelve
 * al último nivel válido.
 */
export const validarTerritorio: CanActivateFn = (route) => {
  return revisar(
    inject(CatalogApi),
    inject(Router),
    inject(NotificacionService),
    route.paramMap.get('codigoComunidad') ?? '',
    route.paramMap.get('codigoProvincia'),
  );
};

async function revisar(
  catalogo: CatalogApi,
  router: Router,
  notificaciones: NotificacionService,
  codigoComunidad: string,
  codigoProvincia: string | null,
): Promise<boolean | UrlTree> {
  let comunidad: Comunidad;
  try {
    comunidad = await catalogo.comunidad(codigoComunidad);
  } catch {
    notificaciones.advertencia(`La comunidad «${codigoComunidad}» no existe o no está disponible.`);
    return router.createUrlTree([RUTA_GESTION_TERRITORIAL]);
  }
  if (codigoProvincia === null) {
    return true;
  }

  let provincia: Provincia;
  try {
    provincia = await catalogo.provincia(codigoProvincia);
  } catch {
    notificaciones.advertencia(`La provincia «${codigoProvincia}» no existe o no está disponible.`);
    return router.createUrlTree([RUTA_GESTION_TERRITORIAL, codigoComunidad]);
  }
  if (provincia.communityCode !== comunidad.code) {
    notificaciones.advertencia(
      `La provincia «${provincia.name}» no pertenece a «${comunidad.name}».`,
    );
    return router.createUrlTree([RUTA_GESTION_TERRITORIAL, codigoComunidad]);
  }
  return true;
}
