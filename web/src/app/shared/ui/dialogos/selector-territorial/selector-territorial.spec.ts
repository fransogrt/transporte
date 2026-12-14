import { Component } from '@angular/core';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { TestBed } from '@angular/core/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatDialogHarness } from '@angular/material/dialog/testing';
import { MatSelectHarness } from '@angular/material/select/testing';

import {
  OpcionTerritorial,
  ProveedorDatosTerritoriales,
  SeleccionTerritorial,
} from './selector-territorial';
import { SelectorTerritorialService } from './selector-territorial-service';

/** Componente anfitrión vacío: el diálogo vive en el overlay del documento. */
@Component({ template: '' })
class AnfitrionPrueba {}

const COMUNIDADES: OpcionTerritorial[] = [
  { codigo: '08', nombre: 'Castilla y León' },
  { codigo: '10', nombre: 'Comunitat Valenciana' },
];

const PROVINCIAS_POR_COMUNIDAD: Record<string, OpcionTerritorial[]> = {
  '08': [
    { codigo: '09', nombre: 'Burgos' },
    { codigo: '24', nombre: 'León' },
  ],
  '10': [{ codigo: '46', nombre: 'Valencia' }],
};

const MUNICIPIOS_POR_PROVINCIA: Record<string, OpcionTerritorial[]> = {
  '09': [
    { codigo: '09003', nombre: 'Burgos' },
    { codigo: '09009', nombre: 'Briviesca' },
  ],
  '24': [],
  '46': [{ codigo: '46250', nombre: 'Valencia' }],
};

interface RegistroLlamadas {
  comunidades: number;
  provincias: string[];
  municipios: string[];
}

type ProveedorConRegistro = ProveedorDatosTerritoriales & { registro: RegistroLlamadas };

function crearProveedor(
  sobrescrituras: Partial<ProveedorDatosTerritoriales> = {},
): ProveedorConRegistro {
  const registro: RegistroLlamadas = { comunidades: 0, provincias: [], municipios: [] };
  const base: ProveedorDatosTerritoriales = {
    comunidades: () => {
      registro.comunidades++;
      return Promise.resolve(COMUNIDADES);
    },
    provincias: (codigoComunidad) => {
      registro.provincias.push(codigoComunidad);
      return Promise.resolve(PROVINCIAS_POR_COMUNIDAD[codigoComunidad] ?? []);
    },
    municipios: (codigoProvincia) => {
      registro.municipios.push(codigoProvincia);
      return Promise.resolve(MUNICIPIOS_POR_PROVINCIA[codigoProvincia] ?? []);
    },
  };
  return { ...base, ...sobrescrituras, registro };
}

/** Abre el selector con el proveedor indicado y prepara el cargador de harnesses. */
function abrir(proveedor: ProveedorDatosTerritoriales): {
  resultado: Promise<SeleccionTerritorial | null>;
  cargador: HarnessLoader;
} {
  const fixture = TestBed.createComponent(AnfitrionPrueba);
  const resultado = TestBed.inject(SelectorTerritorialService).open(
    { titulo: 'Selecciona el municipio' },
    proveedor,
  );
  return { resultado, cargador: TestbedHarnessEnvironment.documentRootLoader(fixture) };
}

/** Textos de las opciones de un desplegable, abriéndolo si hace falta. */
async function textosOpciones(desplegable: MatSelectHarness): Promise<string[]> {
  if (!(await desplegable.isOpen())) {
    await desplegable.open();
  }
  const opciones = await desplegable.getOptions();
  return Promise.all(opciones.map((opcion) => opcion.getText()));
}

/** Deja pasar microtareas y macrotareas pendientes sin avanzar el reloj. */
async function ciclos(veces = 2): Promise<void> {
  for (let i = 0; i < veces; i++) {
    await new Promise((resolver) => setTimeout(resolver, 0));
  }
}

/** Elige comunidad, provincia y municipio con los datos por defecto. */
async function elegirJerarquia(desplegables: MatSelectHarness[]): Promise<void> {
  await desplegables[0].clickOptions({ text: 'Castilla y León' });
  await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Burgos', 'León']);
  await desplegables[1].clickOptions({ text: 'Burgos' });
  await expect.poll(() => textosOpciones(desplegables[2])).toEqual(['Burgos', 'Briviesca']);
  await desplegables[2].clickOptions({ text: 'Briviesca' });
}

describe('Selector territorial', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({});
  });

  it('pide solo las comunidades al abrir y las muestra', async () => {
    const proveedor = crearProveedor();
    const { cargador } = abrir(proveedor);

    const dialogo = await cargador.getHarness(MatDialogHarness);
    expect(await dialogo.getAriaLabel()).toBe('Selecciona el municipio');

    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);
    await expect
      .poll(() => textosOpciones(desplegables[0]))
      .toEqual(['Castilla y León', 'Comunitat Valenciana']);
    expect(proveedor.registro.comunidades).toBe(1);
    expect(proveedor.registro.provincias).toEqual([]);
    expect(proveedor.registro.municipios).toEqual([]);
  });

  it('deja los niveles dependientes deshabilitados hasta cargar su nivel anterior', async () => {
    const proveedor = crearProveedor();
    const { cargador } = abrir(proveedor);

    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);
    await expect.poll(() => desplegables[1].isDisabled()).toBe(true);
    await expect.poll(() => desplegables[2].isDisabled()).toBe(true);
  });

  it('usa el marco común: título accesible, foco inicial y anchura adaptable', async () => {
    const proveedor = crearProveedor();
    const { cargador } = abrir(proveedor);

    await cargador.getHarness(MatDialogHarness);
    const contenedor = document.querySelector('mat-dialog-container');
    await expect.poll(() => contenedor?.contains(document.activeElement) ?? false).toBe(true);

    const etiquetas = [...document.querySelectorAll('mat-form-field mat-label')].map((etiqueta) =>
      etiqueta.textContent?.trim(),
    );
    expect(etiquetas).toEqual(['Comunidad autónoma', 'Provincia', 'Municipio']);

    const panel = document.querySelector<HTMLElement>('.cdk-overlay-pane');
    expect(panel?.style.width).toBe('480px');
    expect(panel?.style.maxWidth).toBe('90vw');
  });

  it('muestra la carga mientras llegan las comunidades', async () => {
    let resolverComunidades: (opciones: OpcionTerritorial[]) => void = () => {};
    const aplazada = new Promise<OpcionTerritorial[]>((resolver) => {
      resolverComunidades = resolver;
    });
    const proveedor = crearProveedor({ comunidades: () => aplazada });
    const { cargador } = abrir(proveedor);

    const dialogo = await cargador.getHarness(MatDialogHarness);
    await expect.poll(() => dialogo.getText()).toContain('Cargando comunidades…');

    resolverComunidades(COMUNIDADES);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);
    await expect
      .poll(() => textosOpciones(desplegables[0]))
      .toEqual(['Castilla y León', 'Comunitat Valenciana']);
  });

  it('muestra vacío cuando no hay comunidades', async () => {
    const proveedor = crearProveedor({ comunidades: () => Promise.resolve([]) });
    const { cargador } = abrir(proveedor);

    const dialogo = await cargador.getHarness(MatDialogHarness);
    await expect.poll(() => dialogo.getText()).toContain('No hay comunidades disponibles.');
  });

  it('pide las provincias al elegir comunidad, sin tocar los municipios', async () => {
    const proveedor = crearProveedor();
    const { cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await expect
      .poll(() => textosOpciones(desplegables[0]))
      .toEqual(['Castilla y León', 'Comunitat Valenciana']);
    await desplegables[0].clickOptions({ text: 'Comunitat Valenciana' });

    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Valencia']);
    expect(proveedor.registro.provincias).toEqual(['10']);
    expect(proveedor.registro.municipios).toEqual([]);
  });

  it('confirma con la jerarquía completa y conserva los ceros iniciales', async () => {
    const proveedor = crearProveedor();
    const { resultado, cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await elegirJerarquia(desplegables);

    const confirmar = await cargador.getHarness(MatButtonHarness.with({ text: 'Seleccionar' }));
    await expect.poll(() => confirmar.isDisabled()).toBe(false);
    await confirmar.click();

    await expect(resultado).resolves.toEqual({
      comunidad: { codigo: '08', nombre: 'Castilla y León' },
      provincia: { codigo: '09', nombre: 'Burgos' },
      municipio: { codigo: '09009', nombre: 'Briviesca' },
    });
    expect(proveedor.registro.provincias).toEqual(['08']);
    expect(proveedor.registro.municipios).toEqual(['09']);
  });

  it('no permite confirmar hasta elegir municipio', async () => {
    const proveedor = crearProveedor();
    const { cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await desplegables[0].clickOptions({ text: 'Castilla y León' });
    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Burgos', 'León']);
    await desplegables[1].clickOptions({ text: 'Burgos' });

    const confirmar = await cargador.getHarness(MatButtonHarness.with({ text: 'Seleccionar' }));
    expect(await confirmar.isDisabled()).toBe(true);
  });

  it('al cambiar de comunidad limpia provincia y municipio', async () => {
    const proveedor = crearProveedor();
    const { cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await elegirJerarquia(desplegables);
    await desplegables[0].clickOptions({ text: 'Comunitat Valenciana' });

    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Valencia']);
    await expect.poll(() => desplegables[1].isEmpty()).toBe(true);
    await expect.poll(() => desplegables[2].isEmpty()).toBe(true);
    await expect.poll(() => desplegables[2].isDisabled()).toBe(true);

    const confirmar = await cargador.getHarness(MatButtonHarness.with({ text: 'Seleccionar' }));
    expect(await confirmar.isDisabled()).toBe(true);
    expect(proveedor.registro.provincias).toEqual(['08', '10']);
    expect(proveedor.registro.municipios).toEqual(['09']);
  });

  it('descarta la respuesta tardía de municipios al cambiar de comunidad', async () => {
    const aplazadas: Array<{ codigo: string; resolver: (opciones: OpcionTerritorial[]) => void }> =
      [];
    const proveedor = crearProveedor({
      municipios: (codigoProvincia) =>
        new Promise<OpcionTerritorial[]>((resolver) => {
          aplazadas.push({ codigo: codigoProvincia, resolver });
        }),
    });
    const { cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await desplegables[0].clickOptions({ text: 'Castilla y León' });
    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Burgos', 'León']);
    await desplegables[1].clickOptions({ text: 'Burgos' });
    await expect.poll(() => aplazadas.length).toBe(1);
    expect(aplazadas[0].codigo).toBe('09');

    // Cambia la comunidad con la consulta de municipios en vuelo.
    await desplegables[0].clickOptions({ text: 'Comunitat Valenciana' });
    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Valencia']);
    await expect.poll(() => desplegables[2].isDisabled()).toBe(true);

    // La respuesta de la provincia anterior llega tarde: no debe aplicarse.
    aplazadas[0].resolver(MUNICIPIOS_POR_PROVINCIA['09']);
    await ciclos();
    expect(await desplegables[2].isDisabled()).toBe(true);

    // La provincia elegida después carga sus municipios con normalidad.
    await desplegables[1].clickOptions({ text: 'Valencia' });
    await expect.poll(() => aplazadas.length).toBe(2);
    aplazadas[1].resolver(MUNICIPIOS_POR_PROVINCIA['46']);
    await expect.poll(() => textosOpciones(desplegables[2])).toEqual(['Valencia']);
    expect(aplazadas.map((aplazada) => aplazada.codigo)).toEqual(['09', '46']);
  });

  it('descarta la respuesta tardía de una selección anterior', async () => {
    const aplazadas: Array<(opciones: OpcionTerritorial[]) => void> = [];
    const provinciasPedidas: string[] = [];
    const proveedor = crearProveedor({
      provincias: (codigoComunidad) => {
        provinciasPedidas.push(codigoComunidad);
        return new Promise<OpcionTerritorial[]>((resolver) => {
          aplazadas.push(resolver);
        });
      },
    });
    const { cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await desplegables[0].clickOptions({ text: 'Castilla y León' });
    await desplegables[0].clickOptions({ text: 'Comunitat Valenciana' });
    expect(aplazadas.length).toBe(2);

    aplazadas[1]([{ codigo: '46', nombre: 'Valencia' }]);
    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Valencia']);

    aplazadas[0]([{ codigo: '09', nombre: 'Burgos' }]);
    await ciclos();
    expect(await textosOpciones(desplegables[1])).toEqual(['Valencia']);
    expect(await desplegables[2].isDisabled()).toBe(true);
    expect(provinciasPedidas).toEqual(['08', '10']);
  });

  it('muestra vacío cuando la provincia no tiene municipios', async () => {
    const proveedor = crearProveedor();
    const { cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await desplegables[0].clickOptions({ text: 'Castilla y León' });
    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Burgos', 'León']);
    await desplegables[1].clickOptions({ text: 'León' });

    const dialogo = await cargador.getHarness(MatDialogHarness);
    await expect.poll(() => dialogo.getText()).toContain('No hay municipios en esta provincia.');
  });

  it('permite reintentar tras un fallo sin perder las selecciones válidas', async () => {
    let fallos = 0;
    const municipiosPedidos: string[] = [];
    const proveedor = crearProveedor({
      municipios: (codigoProvincia) => {
        municipiosPedidos.push(codigoProvincia);
        if (codigoProvincia === '09' && fallos === 0) {
          fallos++;
          return Promise.reject(new Error('El catálogo no está disponible ahora.'));
        }
        return Promise.resolve(MUNICIPIOS_POR_PROVINCIA[codigoProvincia] ?? []);
      },
    });
    const { resultado, cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);
    const dialogo = await cargador.getHarness(MatDialogHarness);

    await desplegables[0].clickOptions({ text: 'Castilla y León' });
    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Burgos', 'León']);
    await desplegables[1].clickOptions({ text: 'Burgos' });
    await expect.poll(() => dialogo.getText()).toContain('El catálogo no está disponible ahora.');

    expect(await desplegables[0].getValueText()).toBe('Castilla y León');
    expect(await desplegables[1].getValueText()).toBe('Burgos');

    const reintentar = await cargador.getHarness(MatButtonHarness.with({ text: 'Reintentar' }));
    await reintentar.click();
    await expect.poll(() => textosOpciones(desplegables[2])).toEqual(['Burgos', 'Briviesca']);
    await desplegables[2].clickOptions({ text: 'Briviesca' });

    const confirmar = await cargador.getHarness(MatButtonHarness.with({ text: 'Seleccionar' }));
    await confirmar.click();

    await expect(resultado).resolves.toEqual({
      comunidad: { codigo: '08', nombre: 'Castilla y León' },
      provincia: { codigo: '09', nombre: 'Burgos' },
      municipio: { codigo: '09009', nombre: 'Briviesca' },
    });
    expect(municipiosPedidos).toEqual(['09', '09']);
    expect(proveedor.registro.provincias).toEqual(['08']);
  });

  it('muestra el fallo del nivel cuando el rechazo no es un Error', async () => {
    const proveedor = crearProveedor({
      municipios: () => Promise.reject('fallo inesperado'),
    });
    const { cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await desplegables[0].clickOptions({ text: 'Castilla y León' });
    await expect.poll(() => textosOpciones(desplegables[1])).toEqual(['Burgos', 'León']);
    await desplegables[1].clickOptions({ text: 'Burgos' });

    const dialogo = await cargador.getHarness(MatDialogHarness);
    await expect.poll(() => dialogo.getText()).toContain('No se han podido cargar los municipios.');
  });

  it('cancelar no devuelve selección', async () => {
    const proveedor = crearProveedor();
    const { resultado, cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await elegirJerarquia(desplegables);
    const cancelar = await cargador.getHarness(MatButtonHarness.with({ text: 'Cancelar' }));
    await cancelar.click();

    await expect(resultado).resolves.toBeNull();
    await expect.poll(() => cargador.hasHarness(MatDialogHarness)).toBe(false);
  });

  it('cerrar con Escape no devuelve selección', async () => {
    const proveedor = crearProveedor();
    const { resultado, cargador } = abrir(proveedor);
    const desplegables = await cargador.getAllHarnesses(MatSelectHarness);

    await elegirJerarquia(desplegables);
    for (const desplegable of desplegables) {
      if (await desplegable.isOpen()) {
        await desplegable.close();
      }
    }
    const dialogo = await cargador.getHarness(MatDialogHarness);
    await dialogo.close();

    await expect(resultado).resolves.toBeNull();
    await expect.poll(() => cargador.hasHarness(MatDialogHarness)).toBe(false);
  });
});
