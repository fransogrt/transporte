package es.transporteslevante.modules.logistics.internal.domain.dto;

/**
 * Comunidad del catálogo con el recuento de sus provincias y su capacidad de
 * eliminación calculada por el servidor.
 */
public record CommunityResponse(String code, String name, long childCount, boolean canDelete,
                                 String deleteBlockedReason) {
}
