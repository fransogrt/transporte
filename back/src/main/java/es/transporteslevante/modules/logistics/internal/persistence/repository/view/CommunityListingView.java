package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.DeletionStatus;

/**
 * Proyección de una comunidad del listado: identidad, nombre y número de sus
 * provincias, leído en la misma sentencia. No carga entidades.
 */
public record CommunityListingView(String code, String name, long provinceCount) {

    public CommunityResponse toResponse() {
        DeletionStatus status = DeletionStatus.withoutChildren(provinceCount, "provincia", "provincias");
        return new CommunityResponse(code, name, provinceCount, status.canDelete(), status.blockedReason());
    }
}
