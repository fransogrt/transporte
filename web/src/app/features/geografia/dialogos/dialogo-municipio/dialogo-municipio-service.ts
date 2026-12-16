import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { firstValueFrom } from 'rxjs';

import { Municipio } from '../../../../api/catalog/catalog.model';
import { ConfiguracionDialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { DatosDialogoMunicipio, DialogoMunicipio } from './dialogo-municipio';

/** Solo un municipio completo es resultado; cualquier otro cierre no lo es. */
function esMunicipio(valor: unknown): valor is Municipio {
  return (
    typeof valor === 'object' &&
    valor !== null &&
    'code' in valor &&
    'name' in valor &&
    'provinceCode' in valor
  );
}

@Injectable({ providedIn: 'root' })
export class DialogoMunicipioService {
  private readonly dialog = inject(MatDialog);

  /**
   * Abre el diálogo de alta o edición y resuelve con el municipio confirmado.
   * Cancelar, cerrar con la cruz, pulsar Escape o hacer clic en el fondo
   * resuelve `null`, sin alterar el estado de quien abrió el diálogo.
   */
  async open(
    configuracion: ConfiguracionDialogo,
    datos: Omit<DatosDialogoMunicipio, 'titulo'>,
  ): Promise<Municipio | null> {
    const referencia = this.dialog.open<
      DialogoMunicipio,
      DatosDialogoMunicipio,
      Municipio
    >(DialogoMunicipio, {
      data: { ...datos, titulo: configuracion.titulo },
      width: configuracion.width ?? '480px',
      maxWidth: configuracion.maxWidth ?? '90vw',
      ariaLabel: configuracion.titulo,
      autoFocus: 'dialog',
    });
    const resultado = await firstValueFrom(referencia.afterClosed());
    return esMunicipio(resultado) ? resultado : null;
  }
}
