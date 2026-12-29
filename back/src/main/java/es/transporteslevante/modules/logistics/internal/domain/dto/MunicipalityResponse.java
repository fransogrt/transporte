package es.transporteslevante.modules.logistics.internal.domain.dto;

/**
 * Municipio del catálogo con su capacidad de eliminación calculada por el
 * servidor: la ordinaria y la excepcional de la última capital.
 */
public record MunicipalityResponse(String code, String name, String provinceCode, boolean canDelete,
                                   String deleteBlockedReason, boolean lastCapital, Long id, boolean sameNameAndCode) {
}
