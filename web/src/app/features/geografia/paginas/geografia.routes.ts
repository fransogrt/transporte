import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'municipios',
  },
  {
    path: 'municipios',
    loadComponent: () => import('./municipios/municipios').then((module) => module.Municipios),
  },
];
