import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { Comunidad } from '../../../../api/catalog/catalog.model';
import { ConfiguracionDialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { DatosDialogoComunidad, DialogoComunidad } from './dialogo-comunidad';

@Injectable({ providedIn: 'root' })
export class DialogoComunidadService {
  private readonly dialog = inject(MatDialog);

  /**
   * Abre el diálogo de alta o edición y resuelve con la comunidad guardada.
   * Cancelar, cerrar con la cruz, pulsar Escape o hacer clic en el fondo
   * resuelve `null`; si hay cambios sin guardar, antes pide confirmación.
   */
  async open(
    configuracion: ConfiguracionDialogo,
    datos: Omit<DatosDialogoComunidad, 'titulo'>,
  ): Promise<Comunidad | null> {
    const referencia = this.dialog.open<DialogoComunidad, DatosDialogoComunidad, Comunidad>(
      DialogoComunidad,
      {
        data: { ...datos, titulo: configuracion.titulo },
        width: configuracion.width ?? '480px',
        maxWidth: configuracion.maxWidth ?? '90vw',
        ariaLabel: configuracion.titulo,
        // El foco abre en el primer campo, marcado con `cdkFocusInitial`, y no en la cruz
        autoFocus: 'first-tabbable',
        // Toda vía de cierre pasa por aquí: también la cruz, Escape y el fondo
        closePredicate: (_resultado, _config, componente) =>
          !(componente instanceof DialogoComunidad) || componente.puedeCerrarse(),
      },
    );
    const resultado = await firstValueFrom(referencia.afterClosed());
    return resultado || null;
  }
}
