package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;

/**
 * Proyección de una provincia con sus referencias resueltas: comunidad, zona con
 * su centro y capital opcional. No carga entidades.
 */
public record ProvinceView(String code, String name, String communityCode, String communityName, Long zoneId,
                           String zoneName, String centerCode, String centerName, String capitalCode,
                           String capitalName, Long capitalId, Long centerId) {

    public Province toProvince() {
        MunicipalityRef capital = capitalCode == null ? null
                : new MunicipalityRef(new MunicipalityCode(capitalCode), capitalName, capitalId);
        return new Province(new ProvinceCode(code), name,
                new AutonomousCommunity(new CommunityCode(communityCode), communityName),
                new LogisticZone(zoneId, zoneName, new MunicipalityRef(new MunicipalityCode(centerCode), centerName, centerId)),
                capital);
    }
}
