import { Municipio, Provincia } from '../../../../api/catalog/catalog.model';

/**
 * Recorte de ejemplo del catálogo territorial para la pantalla de municipios,
 * tomado de la carga peninsular real (`V002__load_peninsular_catalog.sql`
 * del backend). La pantalla todavía no consume la API: la alta, la edición
 * y el borrado operan sobre estas listas en memoria y no guardan nada en el
 * servidor.
 */

/** Provincias del ejemplo, con su capital y el centro de su zona logística. */
export const PROVINCIAS_EJEMPLO: readonly Provincia[] = [
  { code: '09', name: 'Burgos', communityCode: '07', zoneId: 4, capitalCode: '09059', zoneCenterCode: '28079' },
  { code: '14', name: 'Córdoba', communityCode: '01', zoneId: 1, capitalCode: '14021', zoneCenterCode: '14021' },
  { code: '28', name: 'Madrid', communityCode: '13', zoneId: 4, capitalCode: '28079', zoneCenterCode: '28079' },
  { code: '41', name: 'Sevilla', communityCode: '01', zoneId: 1, capitalCode: '41091', zoneCenterCode: '14021' },
  { code: '46', name: 'Valencia/València', communityCode: '10', zoneId: 2, capitalCode: '46250', zoneCenterCode: '46250' },
];

/** Municipios del ejemplo, ordenados por código INE ascendente. */
export const MUNICIPIOS_EJEMPLO: readonly Municipio[] = [
  { code: '09001', name: 'Abajas', provinceCode: '09' },
  { code: '09030', name: 'Ausines, Los', provinceCode: '09' },
  { code: '09047', name: 'Belbimbre', provinceCode: '09' },
  { code: '09059', name: 'Burgos', provinceCode: '09' },
  { code: '14001', name: 'Adamuz', provinceCode: '14' },
  { code: '14007', name: 'Baena', provinceCode: '14' },
  { code: '14013', name: 'Cabra', provinceCode: '14' },
  { code: '14021', name: 'Córdoba', provinceCode: '14' },
  { code: '28005', name: 'Alcalá de Henares', provinceCode: '28' },
  { code: '28074', name: 'Leganés', provinceCode: '28' },
  { code: '28079', name: 'Madrid', provinceCode: '28' },
  { code: '28092', name: 'Móstoles', provinceCode: '28' },
  { code: '41016', name: 'Bollullos de la Mitación', provinceCode: '41' },
  { code: '41069', name: 'Palacios y Villafranca, Los', provinceCode: '41' },
  { code: '41091', name: 'Sevilla', provinceCode: '41' },
  { code: '46001', name: 'Ademuz', provinceCode: '46' },
  { code: '46131', name: 'Gandia', provinceCode: '46' },
  { code: '46170', name: 'Moixent/Mogente', provinceCode: '46' },
  { code: '46250', name: 'València', provinceCode: '46' },
];
