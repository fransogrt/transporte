package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.DeletionStatus;

/**
 * Proyección de un municipio con los hechos que deciden su eliminación, leídos
 * en la misma sentencia: cuántos municipios hay en su provincia, de qué
 * provincia es capital y de qué zona logística es centro. No carga entidades.
 */
public record MunicipalityListingView(String code, String name, String provinceCode,
                                      long municipalitiesOfProvince, long capitalOf, String centerZoneName, Long id, boolean sameNameAndCode) {

    /** Regla de eliminación evaluada sobre los hechos leídos. */
    public DeletionStatus status() {
        return DeletionStatus.ofMunicipality(capitalOf > 0, municipalitiesOfProvince == 1, centerZoneName);
    }

    public MunicipalityResponse toResponse() {
        DeletionStatus status = status();
        return new MunicipalityResponse(code, name, provinceCode, status.canDelete(), status.blockedReason(),
                status.lastCapital(), id, sameNameAndCode);
    }
}
