import { Injectable, Signal, WritableSignal, signal } from '@angular/core';

/** Sentido de una ordenación. */
export type Direccion = 'asc' | 'desc';

/** Estado de visualización de un listado de gestión. */
export interface EstadoListado {
  /** Texto de búsqueda. */
  busqueda: string;
  /** Página actual, desde uno. */
  pagina: number;
  tamanoPagina: number;
  /** Campo por el que se ordena. */
  orden: string;
  direccion: Direccion;
}

/** Campo y sentido vigentes de una ordenación. */
export interface OrdenListado {
  readonly orden: string;
  readonly direccion: Direccion;
}

export interface OpcionesEstadoTabla<T> {
  /**
   * Corrige un valor leído del almacenamiento: devuelve uno válido. Sin él, el
   * valor se toma tal cual.
   */
  readonly sanear?: (valor: T) => T;
}

/**
 * Estado de visualización de un listado, asociado a una clave. Vive en una
 * señal y se conserva en el almacenamiento de la pestaña con cada cambio, de
 * modo que sobrevive a navegar, recargar o cambiar de sección del panel. Lo
 * conservado es solo preferencias de visualización, nunca datos del catálogo.
 */
export class EstadoTabla<T extends object> {
  private readonly interno: WritableSignal<T>;
  private readonly porDefecto: T;

  /** Estado vigente, para leerlo de forma reactiva. */
  readonly valor: Signal<T>;

  constructor(
    private readonly clave: string,
    private readonly almacen: Storage | null,
    porDefecto: T,
    private readonly sanear: (valor: T) => T = (valor) => valor,
  ) {
    this.porDefecto = porDefecto;
    this.interno = signal(this.leer(porDefecto));
    this.valor = this.interno.asReadonly();
  }

  /** Cambia parte del estado, lo conserva y lo notifica. */
  actualizar(cambios: Partial<T>): void {
    this.establecer({ ...this.interno(), ...cambios });
  }

  /** Vuelve al estado inicial y lo conserva. */
  restablecer(): void {
    this.establecer({ ...this.porDefecto });
  }

  private establecer(valor: T): void {
    const saneado = this.sanear(valor);
    this.interno.set(saneado);
    if (this.almacen) {
      try {
        this.almacen.setItem(this.clave, JSON.stringify(saneado));
      } catch {
        // Sin espacio o con el almacenamiento bloqueado, el estado vive solo en memoria.
      }
    }
  }

  /**
   * Lee lo conservado y lo completa con los valores por defecto: un campo
   * ausente o de otro tipo vuelve al suyo, y los desconocidos se ignoran. Un
   * almacenamiento ilegible o bloqueado no impide arrancar.
   */
  private leer(porDefecto: T): T {
    let guardado: unknown = null;
    if (this.almacen) {
      try {
        const texto = this.almacen.getItem(this.clave);
        guardado = texto === null ? null : JSON.parse(texto);
      } catch {
        guardado = null;
      }
    }
    const validos: Record<string, unknown> = {};
    if (esObjeto(guardado)) {
      for (const [campo, defecto] of Object.entries(porDefecto)) {
        if (typeof guardado[campo] === typeof defecto) {
          validos[campo] = guardado[campo];
        }
      }
    }
    return this.sanear({ ...porDefecto, ...validos });
  }
}

function esObjeto(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

function almacenDeSesion(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Estado de los listados de gestión, uno por clave. Devuelve la misma instancia
 * para una misma clave, de modo que todas las vistas que la usan comparten el
 * estado, y lo conserva en `sessionStorage`.
 */
@Injectable({ providedIn: 'root' })
export class EstadoTablaService {
  private readonly almacen = almacenDeSesion();
  private readonly estados = new Map<string, EstadoTabla<object>>();

  obtener<T extends object>(
    clave: string,
    porDefecto: T,
    opciones: OpcionesEstadoTabla<T> = {},
  ): EstadoTabla<T> {
    const existente = this.estados.get(clave) as EstadoTabla<T> | undefined;
    if (existente) {
      return existente;
    }
    const estado = new EstadoTabla<T>(clave, this.almacen, porDefecto, opciones.sanear);
    this.estados.set(clave, estado as unknown as EstadoTabla<object>);
    return estado;
  }
}
