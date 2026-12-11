import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./acceso/acceso').then((module) => module.Acceso),
  },
];
