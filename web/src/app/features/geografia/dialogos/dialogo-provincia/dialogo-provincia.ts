import { Component, computed, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidatorFn,
  Validators,
} from '@angular/forms';
import { MatAutocomplete, MatAutocompleteTrigger, MatOption } from '@angular/material/autocomplete';
import { MatButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogRef } from '@angular/material/dialog';
import { MatError, MatFormField, MatLabel } from '@angular/material/form-field';
import { MatInput } from '@angular/material/input';
import { MatSelect } from '@angular/material/select';

import { mensajeErrorApi } from '../../../../api/api';
import { CatalogApi } from '../../../../api/catalog/catalog-api';
import {
  Comunidad,
  Municipio,
  Provincia,
  ZonaLogistica,
} from '../../../../api/catalog/catalog.model';
import { buscarFilas } from '../../../../core/estado-tablas/consulta';
import { Dialogo } from '../../../../shared/ui/componentes/dialogo/dialogo';
import { ConfirmacionService } from '../../../../shared/ui/dialogos/confirmacion/confirmacion-service';
import { DescarteProtegido, falloDeGuardado, rechazarEnElCampo } from '../descarte-protegido';
import { FocoDelGuardado } from '../foco-del-guardado';

/** Datos de apertura del diálogo de provincia: alta vacía o edición de una existente. */
export interface DatosDialogoProvincia {
  titulo: string;
  modo: 'alta' | 'edicion';
  /** Comunidad de la que cuelga la provincia. En el alta se hereda y no se elige. */
  comunidad: Comunidad;
  /** Provincia a editar; en alta no llega. Su código INE queda fijo. */
  provincia?: Provincia;
}

/** El código INE de una provincia son dos dígitos; los ceros iniciales cuentan. */
const PATRON_CODIGO = /^\d{2}$/;

/** La capital tiene que ser un municipio de la lista de la propia provincia. */
function capitalValida(
  resolver: (valor: number | string) => Municipio | undefined,
  admiteSinCapital: () => boolean,
): ValidatorFn {
  return (control: AbstractControl): { capitalInvalida: true } | null => {
    const valor = control.value;
    if (valor === null || valor === '') {
      return admiteSinCapital() ? null : { capitalInvalida: true };
    }
    return resolver(valor) ? null : { capitalInvalida: true };
  };
}

@Component({
  imports: [
    Dialogo,
    MatAutocomplete,
    MatAutocompleteTrigger,
    MatButton,
    MatDialogClose,
    MatError,
    MatFormField,
    MatInput,
    MatLabel,
    MatOption,
    MatSelect,
    ReactiveFormsModule,
  ],
  templateUrl: './dialogo-provincia.html',
  styleUrl: './dialogo-provincia.scss',
})
export class DialogoProvincia {
  protected readonly data = inject<DatosDialogoProvincia>(MAT_DIALOG_DATA);
  private readonly referencia = inject<MatDialogRef<DialogoProvincia, Provincia>>(MatDialogRef);
  private readonly catalogo = inject(CatalogApi);
  private readonly confirmacion = inject(ConfirmacionService);
  protected readonly descarte = new DescarteProtegido();
  protected readonly foco = new FocoDelGuardado();

  protected readonly editando = this.data.modo === 'edicion';
  /**
   * Solo se ofrece «Sin capital» mientras la provincia no tiene capital: una
   * capital asignada se sustituye por otra, pero no se retira.
   */
  protected readonly admiteSinCapital = !this.editando || !this.data.provincia?.capitalCode;
  protected readonly guardando = signal(false);
  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal('');
  protected readonly errorServidor = signal('');
  protected readonly busquedaCapital = signal('');
  private readonly municipios = signal<readonly Municipio[]>([]);
  protected readonly zonas = signal<readonly ZonaLogistica[]>([]);
  protected readonly comunidades = signal<readonly Comunidad[]>([]);
  private guardado = false;
  /**
   * Valor con el que se abrió el diálogo. Es el punto de partida mientras cargan
   * las opciones y también si la carga falla; al cargarse se renueva.
   */
  private inicial = '';

  /** Candidatas a capital de la provincia, filtradas por lo escrito. */
  protected readonly capitalesFiltradas = computed(() =>
    buscarFilas(
      this.municipios(),
      this.busquedaCapital(),
      (municipio) => `${municipio.name} ${municipio.code}`,
    ),
  );

  /** Nombre del municipio elegido como capital; el autocompletado lo muestra en su lugar. */
  protected readonly nombresCapital = computed(() => {
    const vistos = new Set<string>();
    const repetidos = new Set<string>();
    const clave = (m: Municipio) => `${m.code}:${m.name}`;
    for (const municipio of this.municipios()) {
      if (vistos.has(clave(municipio))) repetidos.add(clave(municipio));
      vistos.add(clave(municipio));
    }
    return new Map(
      this.municipios().map((m) => [
        m.id,
        repetidos.has(clave(m)) ? `${m.name} · ID ${m.id}` : m.name,
      ]),
    );
  });

  protected readonly nombreCapital = (id: number | string | null): string => {
    return typeof id === 'number' ? (this.nombresCapital().get(id) ?? '') : (id ?? '');
  };

  /**
   * Texto del error de la capital: el del servidor si la rechazó y, si no, el de
   * una capital que no es un municipio de la provincia.
   */
  protected readonly errorCapital = (): string => {
    const capital = this.formulario.controls.capital;
    if (capital.hasError('servidor')) {
      return capital.getError('servidor');
    }
    return capital.hasError('capitalInvalida') ? 'Elige un municipio de la propia provincia.' : '';
  };

  protected readonly idNota = 'dialogo-provincia-nota';

  /** Una opción aporta el id. Un INE escrito solo identifica una capital si es único. */
  private resolverCapital(valor: number | string | null): Municipio | undefined {
    if (typeof valor === 'number') return this.municipios().find((m) => m.id === valor);
    const candidatas = this.municipios().filter((m) => m.code === valor);
    return candidatas.length === 1 ? candidatas[0] : undefined;
  }

  protected readonly formulario = new FormGroup({
    codigo: new FormControl(this.data.provincia?.code ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.pattern(PATRON_CODIGO)],
    }),
    nombre: new FormControl(this.data.provincia?.name ?? '', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(200)],
    }),
    comunidad: new FormControl(
      this.editando ? this.data.provincia!.communityCode : this.data.comunidad.code,
      { nonNullable: true, validators: [Validators.required] },
    ),
    // La capital se asigna cuando sus opciones ya están cargadas: así el campo
    // muestra su nombre desde el primer momento.
    zona: new FormControl<number | null>(this.data.provincia?.zoneId ?? null, {
      validators: [Validators.required],
    }),
    capital: new FormControl<number | string | null>(null, {
      validators: [
        capitalValida(
          (valor) => this.resolverCapital(valor),
          () => this.admiteSinCapital,
        ),
      ],
    }),
  });

  constructor() {
    // En el alta la comunidad se hereda: no se elige
    if (!this.editando) {
      this.formulario.controls.comunidad.disable();
    } else {
      // Los códigos INE existentes no se modifican: al editar se muestran como texto
      // y el control queda deshabilitado, así un rechazo que lo señale va al aviso
      this.formulario.controls.codigo.disable();
    }
    // Hasta cargar las zonas y los municipios no se pueden elegir
    this.formulario.controls.zona.disable();
    this.formulario.controls.capital.disable();
    this.inicial = this.valor();
    void this.cargar();
  }

  protected async cargar(): Promise<void> {
    this.cargando.set(true);
    this.errorCarga.set('');
    const codigo = this.data.provincia?.code;
    try {
      const [zonas, comunidades, municipios] = await Promise.all([
        this.catalogo.zonas(),
        this.editando ? this.catalogo.comunidades() : Promise.resolve([]),
        codigo ? this.catalogo.municipios(codigo) : Promise.resolve([]),
      ]);
      this.zonas.set(zonas);
      this.comunidades.set(comunidades);
      this.municipios.set(municipios);
      this.formulario.controls.zona.enable();
      // En el alta la capital no se elige ni se envía: su control queda deshabilitado, así
      // un rechazo que la señale se explica en el aviso y no junto a un campo que no existe
      this.formulario.controls.capital.reset(
        { value: this.data.provincia?.capitalId ?? null, disabled: !this.editando },
        { emitEvent: false },
      );
      // Lo cargado es el punto de partida: no cuenta como cambio del formulario
      this.inicial = this.valor();
    } catch (error) {
      this.errorCarga.set(mensajeErrorApi(error));
    } finally {
      this.cargando.set(false);
    }
  }

  protected alBuscarCapital(evento: Event): void {
    this.busquedaCapital.set((evento.target as HTMLInputElement).value);
  }

  /** Al elegir se limpia el filtro, para que la próxima búsqueda empiece completa. */
  protected alElegirCapital(): void {
    this.busquedaCapital.set('');
  }

  /** Protege los cambios sin guardar al cerrar por cualquiera de las vías. */
  puedeCerrarse(): boolean {
    if (this.guardado) {
      return true;
    }
    return this.descarte.permitirCierre(
      () => this.valor() !== this.inicial,
      () => this.guardando(),
      () => this.referencia.close(),
    );
  }

  /** Guarda solo al pulsar Guardar; cambiar de comunidad pide confirmación. */
  protected async guardar(): Promise<void> {
    if (this.guardando()) {
      return;
    }
    // Sin opciones cargadas no se guarda: la zona y la capital no serían fiables
    if (this.formulario.invalid || this.cargando() || this.errorCarga()) {
      this.formulario.markAllAsTouched();
      return;
    }
    const valores = this.formulario.getRawValue();
    const actual = this.data.provincia;
    if (actual && valores.comunidad !== actual.communityCode) {
      const nombreDe = (codigo: string): string =>
        this.comunidades().find((comunidad) => comunidad.code === codigo)?.name ?? codigo;
      const confirmado = await this.confirmacion.open(
        { titulo: 'Cambiar de comunidad' },
        {
          mensaje: `La provincia pasará de «${nombreDe(actual.communityCode)}» a «${nombreDe(valores.comunidad)}». ¿Continuar?`,
          textoAceptar: 'Continuar',
        },
      );
      if (!confirmado) {
        return;
      }
    }
    // «Guardar» se deshabilita al enviar y un control deshabilitado suelta el foco:
    // antes de que ocurra, el foco se queda dentro del diálogo
    this.foco.alEmpezarAGuardar();
    this.guardando.set(true);
    this.errorServidor.set('');
    try {
      const elegida = this.resolverCapital(valores.capital);
      const guardada = actual
        ? await this.catalogo.actualizarProvincia(valores.codigo, {
            name: valores.nombre,
            communityCode: valores.comunidad,
            zoneId: valores.zona!,
            // La capital solo se envía si cambia: se sustituye, nunca se retira
            ...(elegida && elegida.id !== actual.capitalId
              ? { capitalCode: elegida.code, capitalId: elegida.id }
              : {}),
          })
        : await this.catalogo.crearProvincia({
            code: valores.codigo,
            name: valores.nombre,
            communityCode: this.data.comunidad.code,
            zoneId: valores.zona!,
          });
      this.guardado = true;
      this.referencia.close(guardada);
    } catch (error) {
      const fallo = falloDeGuardado(error);
      // El rechazo se lee junto al campo que lo motivó; si no identifica ninguno, en el aviso
      this.errorServidor.set(rechazarEnElCampo(this.formulario, fallo) ? '' : fallo.mensaje);
      // Y el foco va a ese campo o, si no lo hay, al aviso
      this.foco.alSerRechazado(fallo);
    } finally {
      this.guardando.set(false);
    }
  }

  private valor(): string {
    return JSON.stringify(this.formulario.getRawValue());
  }
}
