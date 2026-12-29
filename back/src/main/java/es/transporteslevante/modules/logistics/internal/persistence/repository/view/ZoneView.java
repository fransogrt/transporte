package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;

/**
 * Proyección de una zona logística con el centro resuelto.
 */
public record ZoneView(Long id, String name, String centerCode, String centerName, Long centerId) {

    public LogisticZone toZone() {
        return new LogisticZone(id, name, new MunicipalityRef(new MunicipalityCode(centerCode), centerName, centerId));
    }
}
