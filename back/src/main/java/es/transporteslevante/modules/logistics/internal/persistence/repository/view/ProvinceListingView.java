package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.DeletionStatus;

/**
 * Proyección de una provincia del listado con sus referencias resueltas: los
 * códigos y nombres de su capital opcional y de su zona, y el número de sus
 * municipios, todo leído en la misma sentencia. No carga entidades.
 */
public record ProvinceListingView(String code, String name, String communityCode, Long zoneId,
                                  String capitalCode, String zoneCenterCode, String capitalName,
                                  String zoneName, long municipalityCount, Long capitalId, Long zoneCenterId) {

    public ProvinceResponse toResponse() {
        DeletionStatus status = DeletionStatus.withoutChildren(municipalityCount, "municipio", "municipios");
        return new ProvinceResponse(code, name, communityCode, zoneId, capitalCode, zoneCenterCode,
                capitalName, zoneName, municipalityCount, status.canDelete(), status.blockedReason(), capitalId, zoneCenterId);
    }
}
