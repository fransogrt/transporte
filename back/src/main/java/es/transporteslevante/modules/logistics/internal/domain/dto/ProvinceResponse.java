package es.transporteslevante.modules.logistics.internal.domain.dto;

/**
 * Provincia del catálogo con los nombres de su capital y de su zona, el
 * recuento de sus municipios y su capacidad de eliminación calculada por el
 * servidor.
 */
public record ProvinceResponse(String code, String name, String communityCode, long zoneId,
                                String capitalCode, String zoneCenterCode, String capitalName,
                                String zoneName, long childCount, boolean canDelete,
                                String deleteBlockedReason, Long capitalId, Long zoneCenterId) {
}
