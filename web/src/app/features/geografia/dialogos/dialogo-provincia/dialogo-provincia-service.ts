import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { Provincia } from '../../../../api/catalog/catalog.model';
import { ConfiguracionDialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { DatosDialogoProvincia, DialogoProvincia } from './dialogo-provincia';

@Injectable({ providedIn: 'root' })
export class DialogoProvinciaService {
  private readonly dialog = inject(MatDialog);

  /**
   * Abre el diálogo de alta o edición y resuelve con la provincia guardada.
   * Cancelar, cerrar con la cruz, pulsar Escape o hacer clic en el fondo
   * resuelve `null`; si hay cambios sin guardar, antes pide confirmación.
   */
  async open(
    configuracion: ConfiguracionDialogo,
    datos: Omit<DatosDialogoProvincia, 'titulo'>,
  ): Promise<Provincia | null> {
    const referencia = this.dialog.open<DialogoProvincia, DatosDialogoProvincia, Provincia>(
      DialogoProvincia,
      {
        data: { ...datos, titulo: configuracion.titulo },
        width: configuracion.width ?? '520px',
        maxWidth: configuracion.maxWidth ?? '90vw',
        ariaLabel: configuracion.titulo,
        // El foco abre en el primer campo, marcado con `cdkFocusInitial`, y no en la cruz
        autoFocus: 'first-tabbable',
        // Toda vía de cierre pasa por aquí: también la cruz, Escape y el fondo
        closePredicate: (_resultado, _config, componente) =>
          !(componente instanceof DialogoProvincia) || componente.puedeCerrarse(),
      },
    );
    const resultado = await firstValueFrom(referencia.afterClosed());
    return resultado || null;
  }
}
