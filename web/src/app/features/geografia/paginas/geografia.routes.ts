import { Routes } from '@angular/router';

import { validarTerritorio } from './validar-territorio';

/**
 * Gestión territorial del panel del trabajador: un nivel por ruta. Cada nivel
 * comprueba sus códigos antes de abrirse y nombra la pestaña; provincias y
 * municipios la completan con su territorio cuando lo leen.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Comunidades autónomas',
    loadComponent: () => import('./comunidades/comunidades').then((module) => module.Comunidades),
  },
  {
    path: ':codigoComunidad',
    title: 'Provincias',
    canActivate: [validarTerritorio],
    loadComponent: () => import('./provincias/provincias').then((module) => module.Provincias),
  },
  {
    path: ':codigoComunidad/:codigoProvincia',
    title: 'Municipios',
    canActivate: [validarTerritorio],
    loadComponent: () => import('./municipios/municipios').then((module) => module.Municipios),
  },
];
