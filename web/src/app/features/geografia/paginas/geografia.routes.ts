import { Routes } from '@angular/router';

import { validarTerritorio } from './validar-territorio';

/**
 * Gestión territorial del panel del trabajador: un nivel por ruta. Cada nivel
 * comprueba sus códigos antes de abrirse.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./comunidades/comunidades').then((module) => module.Comunidades),
  },
  {
    path: ':codigoComunidad',
    canActivate: [validarTerritorio],
    loadComponent: () => import('./provincias/provincias').then((module) => module.Provincias),
  },
  {
    path: ':codigoComunidad/:codigoProvincia',
    canActivate: [validarTerritorio],
    loadComponent: () => import('./municipios/municipios').then((module) => module.Municipios),
  },
];
