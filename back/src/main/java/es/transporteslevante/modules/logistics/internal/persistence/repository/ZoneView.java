package es.transporteslevante.modules.logistics.internal.persistence.repository;

import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.MunicipalityRef;

/**
 * Proyección de una zona logística con el centro resuelto.
 */
public record ZoneView(Long id, String name, String centerCode, String centerName) {

    LogisticZone toZone() {
        return new LogisticZone(id, name, new MunicipalityRef(new MunicipalityCode(centerCode), centerName));
    }
}
