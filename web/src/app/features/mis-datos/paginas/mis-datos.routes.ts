import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./mis-datos/mis-datos').then((module) => module.MisDatos),
  },
];
