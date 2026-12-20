import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { ConfiguracionDialogo } from '../../componentes/dialogo/dialogo';
import {
  DatosSelectorTerritorial,
  ProveedorDatosTerritoriales,
  SelectorTerritorial,
  SeleccionTerritorial,
} from './selector-territorial';

/** Solo la confirmación devuelve una selección; cualquier otro cierre no es resultado. */
function esSeleccion(valor: unknown): valor is SeleccionTerritorial {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'comunidad' in valor &&
    'provincia' in valor &&
    'municipio' in valor
  );
}

@Injectable({ providedIn: 'root' })
export class SelectorTerritorialService {
  private readonly dialog = inject(MatDialog);

  /**
   * Abre el selector territorial con el proveedor de datos indicado y resuelve
   * con la jerarquía confirmada. Cancelar, cerrar con la cruz, pulsar Escape
   * o hacer clic en el fondo resuelve `null`, sin alterar el estado de quien
   * abrió el diálogo.
   */
  async open(
    configuracion: ConfiguracionDialogo,
    proveedor: ProveedorDatosTerritoriales,
  ): Promise<SeleccionTerritorial | null> {
    const referencia = this.dialog.open<
      SelectorTerritorial,
      DatosSelectorTerritorial,
      SeleccionTerritorial
    >(SelectorTerritorial, {
      data: { titulo: configuracion.titulo, proveedor },
      width: configuracion.width ?? '480px',
      maxWidth: configuracion.maxWidth ?? '90vw',
      ariaLabel: configuracion.titulo,
      // El foco abre en el primer desplegable, marcado con `cdkFocusInitial`, y no en la cruz
      autoFocus: 'first-tabbable',
    });
    const resultado = await firstValueFrom(referencia.afterClosed());
    return esSeleccion(resultado) ? resultado : null;
  }
}
