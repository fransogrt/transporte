import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () =>
      import('./features/inicio/paginas/inicio.routes').then((module) => module.routes),
  },
];
