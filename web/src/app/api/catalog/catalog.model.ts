/** Comunidad autónoma del catálogo territorial. Código INE de dos dígitos, como texto. */
export interface Comunidad {
  code: string;
  name: string;
}

/** Provincia del catálogo territorial. La capital es nula hasta que se selecciona. */
export interface Provincia {
  code: string;
  name: string;
  communityCode: string;
  zoneId: number;
  capitalCode: string | null;
  zoneCenterCode: string;
}

/** Municipio del catálogo territorial. Código INE de cinco dígitos, como texto. */
export interface Municipio {
  code: string;
  name: string;
  provinceCode: string;
}
