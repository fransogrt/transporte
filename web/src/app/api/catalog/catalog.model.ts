/** Comunidad autónoma del catálogo territorial. Código INE de dos dígitos, como texto. */
export interface Comunidad {
  code: string;
  name: string;
  /** Provincias de la comunidad. */
  childCount: number;
  /** La eliminación ordinaria está permitida. */
  canDelete: boolean;
  /** Por qué no se puede eliminar; nulo cuando sí se puede. */
  deleteBlockedReason: string | null;
}

/** Provincia del catálogo territorial. La capital es nula hasta que se selecciona. */
export interface Provincia {
  code: string;
  name: string;
  communityCode: string;
  zoneId: number;
  capitalCode: string | null;
  capitalId: number | null;
  zoneCenterCode: string;
  zoneCenterId: number;
  /** Nombre de la capital; nulo mientras la provincia no tiene capital. */
  capitalName: string | null;
  zoneName: string;
  /** Municipios de la provincia. */
  childCount: number;
  canDelete: boolean;
  deleteBlockedReason: string | null;
}

/** Municipio del catálogo territorial. Código INE de cinco dígitos, como texto. */
export interface Municipio {
  id: number;
  sameNameAndCode: boolean;
  code: string;
  name: string;
  provinceCode: string;
  canDelete: boolean;
  deleteBlockedReason: string | null;
  /**
   * Es la capital y el último municipio de su provincia: admite la eliminación
   * excepcional, que retira la capital y exige una confirmación expresa.
   */
  lastCapital: boolean;
}

/** Zona logística fija, con el municipio que hace de centro. */
export interface ZonaLogistica {
  id: number;
  name: string;
  centerCode: string;
  centerId: number;
}

export function nombreMunicipio(municipio: Municipio): string {
  return municipio.sameNameAndCode ? `${municipio.name} · ID ${municipio.id}` : municipio.name;
}

/** Página de municipios del servidor. La página empieza en cero. */
export interface PaginaMunicipios {
  items: Municipio[];
  page: number;
  size: number;
  totalElements: number;
}

/** Campos por los que el servidor ordena los municipios. */
export type CampoOrdenMunicipios = 'code' | 'name';

/** Sentido de la ordenación. */
export type SentidoOrden = 'asc' | 'desc';

/** Consulta de una página de municipios. */
export interface ConsultaMunicipios {
  provinceCode: string;
  /** Búsqueda parcial por nombre o código; vacía para no filtrar. */
  search: string;
  /** Índice de página desde cero. */
  page: number;
  size: number;
  sort: CampoOrdenMunicipios;
  order: SentidoOrden;
}

/** Datos del alta y de la edición de una comunidad. */
export interface EntradaComunidad {
  code: string;
  name: string;
}

/** Datos del alta de una provincia: nace sin capital. */
export interface EntradaProvincia {
  code: string;
  name: string;
  communityCode: string;
  zoneId: number;
}

/** Cambios de una provincia; solo se envían los campos presentes. */
export interface CambiosProvincia {
  name?: string;
  communityCode?: string;
  zoneId?: number;
  capitalCode?: string | null;
  capitalId?: number;
}

/** Datos del alta y del cambio de nombre de un municipio. */
export interface EntradaMunicipio {
  code: string;
  name: string;
  provinceCode: string;
}
