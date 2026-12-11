import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./seguimiento/seguimiento').then((module) => module.Seguimiento),
  },
];
