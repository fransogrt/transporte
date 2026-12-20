import { provideHttpClient, withXsrfConfiguration } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { TitleStrategy, provideRouter } from '@angular/router';
import { TituloDocumento } from './core/titulo-documento/titulo-documento';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // El backend publica el token CSRF en la cookie `XSRF-TOKEN` y lo espera en la
    // cabecera del contrato; Angular lo adjunta a cada escritura.
    provideHttpClient(
      withXsrfConfiguration({ cookieName: 'XSRF-TOKEN', headerName: 'X-CSRF-TOKEN' }),
    ),
    // La pestaña nombra la pantalla de la ruta, seguida de la aplicación
    { provide: TitleStrategy, useExisting: TituloDocumento },
    provideRouter(routes),
  ],
};
