import { HttpErrorResponse } from '@angular/common/http';
import { FormControl, FormGroup, Validators } from '@angular/forms';

import { CampoDeTerritorio, falloDeGuardado, rechazarEnElCampo } from './descarte-protegido';

/** Un rechazo del servidor tal como lo entrega `HttpClient`: estado y `problem+json`. */
function rechazo(estado: number, detail?: string): HttpErrorResponse {
  return new HttpErrorResponse({
    status: estado,
    statusText: '',
    url: '/api/communities',
    error: detail === undefined ? null : { type: 'about:blank', status, detail },
  });
}

/**
 * Los mensajes con los que el backend rechaza cada campo. Deben ser los mismos
 * que fija `CatalogIntegrationTest`; si uno cambia, esta prueba falla antes de
 * que el error deje de aparecer junto a su campo.
 */
const MENSAJES: readonly (readonly [campo: CampoDeTerritorio, mensaje: string])[] = [
  ['codigo', 'El código debe ser un texto de 2 dígitos.'],
  ['codigo', 'El código debe ser un texto de 5 dígitos.'],
  ['codigo', 'El territorio queda fuera de la cobertura peninsular.'],
  ['codigo', 'El código del municipio debe empezar por el de su provincia existente.'],
  ['nombre', 'El nombre es obligatorio y admite como máximo 200 caracteres.'],
  ['comunidad', 'La comunidad indicada no existe.'],
  ['zona', 'La zona indicada no existe.'],
  ['zona', 'El identificador de zona debe ser un entero positivo.'],
  ['capital', 'La capital debe ser un municipio de la propia provincia.'],
  ['capital', 'Una capital asignada no se retira: sustitúyela por otro municipio de la provincia.'],
];

describe('Traducción del rechazo de un guardado', () => {
  it.each(MENSAJES)('un 400 con «%s» se refiere al campo %s', (campo, mensaje) => {
    const fallo = falloDeGuardado(rechazo(400, mensaje));

    expect(fallo).toEqual({ mensaje, codigoDuplicado: false, campo });
  });

  it('el código duplicado es el único conflicto que se refiere a un campo', () => {
    expect(falloDeGuardado(rechazo(409, 'El código indicado ya existe.'))).toEqual({
      mensaje: 'El código indicado ya existe.',
      codigoDuplicado: true,
      campo: 'codigo',
    });
    for (const detail of [
      'Otro cambio concurrente impidió completar la operación.',
      'La operación entra en conflicto con referencias existentes.',
    ]) {
      expect(falloDeGuardado(rechazo(409, detail))).toEqual({
        mensaje: detail,
        codigoDuplicado: false,
        campo: null,
      });
    }
  });

  it('un rechazo que no se refiere a ningún campo no lo inventa', () => {
    for (const error of [
      rechazo(400, 'El formato de la petición no es válido.'),
      rechazo(400, 'El cuerpo debe incluir al menos un campo permitido.'),
      rechazo(404, 'El código solicitado no existe.'),
      rechazo(500, 'Error interno.'),
      rechazo(503),
      new Error('Sin conexión'),
    ]) {
      const fallo = falloDeGuardado(error);

      expect(fallo.codigoDuplicado).toBe(false);
      expect(fallo.campo).toBeNull();
      expect(fallo.mensaje).not.toBe('');
    }
    // Sin `detail`, el mensaje es el genérico con el que se puede reintentar
    expect(falloDeGuardado(rechazo(503)).mensaje).toBe(
      'No se ha podido completar la consulta. Inténtalo de nuevo.',
    );
  });
});

describe('Rechazo junto al campo', () => {
  function formulario() {
    return new FormGroup({
      nombre: new FormControl('Fuera', { nonNullable: true, validators: [Validators.required] }),
      zona: new FormControl<number | null>(2),
    });
  }

  it('marca el campo con el mensaje del servidor y lo da por tocado', () => {
    const form = formulario();
    const fallo = falloDeGuardado(
      rechazo(400, 'El nombre es obligatorio y admite como máximo 200 caracteres.'),
    );

    expect(rechazarEnElCampo(form, fallo)).toBe(true);
    expect(form.controls.nombre.hasError('servidor')).toBe(true);
    expect(form.controls.nombre.getError('servidor')).toBe(fallo.mensaje);
    expect(form.controls.nombre.touched).toBe(true);
    expect(form.controls.nombre.value).toBe('Fuera');
    // El mensaje con mayúscula inicial es el que fija el backend
    expect(fallo.mensaje).toBe('El nombre es obligatorio y admite como máximo 200 caracteres.');
    // Los demás campos no se tocan
    expect(form.controls.zona.errors).toBeNull();
  });

  it('el código duplicado se marca con el error propio que da su explicación', () => {
    const form = new FormGroup({
      codigo: new FormControl('18', { nonNullable: true }),
    });

    expect(
      rechazarEnElCampo(form, falloDeGuardado(rechazo(409, 'El código indicado ya existe.'))),
    ).toBe(true);
    expect(form.controls.codigo.hasError('duplicado')).toBe(true);
    expect(form.controls.codigo.hasError('servidor')).toBe(false);
  });

  it('no se lleva a un campo que el formulario no tiene ni a uno deshabilitado', () => {
    const form = formulario();
    // Sin campo identificado
    expect(rechazarEnElCampo(form, falloDeGuardado(rechazo(500, 'Error interno.')))).toBe(false);
    // Campo que este formulario no tiene
    expect(
      rechazarEnElCampo(form, falloDeGuardado(rechazo(400, 'La comunidad indicada no existe.'))),
    ).toBe(false);
    // Campo deshabilitado, como el código INE al editar: no se puede corregir
    form.controls.nombre.disable();
    expect(
      rechazarEnElCampo(
        form,
        falloDeGuardado(
          rechazo(400, 'El nombre es obligatorio y admite como máximo 200 caracteres.'),
        ),
      ),
    ).toBe(false);
    expect(form.controls.nombre.errors).toBeNull();
  });
});
