import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadChildren: () =>
      import('./features/inicio/paginas/inicio.routes').then((module) => module.routes),
  },
  {
    path: 'seguimiento',
    loadChildren: () =>
      import('./features/seguimiento/paginas/seguimiento.routes').then((module) => module.routes),
  },
  {
    path: 'acceso',
    loadChildren: () =>
      import('./features/acceso/paginas/acceso.routes').then((module) => module.routes),
  },
  {
    path: 'registro',
    loadChildren: () =>
      import('./features/registro/paginas/registro.routes').then((module) => module.routes),
  },
  {
    path: 'mis-datos',
    loadChildren: () =>
      import('./features/mis-datos/paginas/mis-datos.routes').then((module) => module.routes),
  },
  {
    path: 'gestion-territorial',
    loadChildren: () =>
      import('./features/geografia/paginas/geografia.routes').then((module) => module.routes),
  },
];
