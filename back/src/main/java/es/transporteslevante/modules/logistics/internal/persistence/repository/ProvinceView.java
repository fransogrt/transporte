package es.transporteslevante.modules.logistics.internal.persistence.repository;

import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;

/**
 * Proyección de una provincia con sus referencias resueltas: comunidad, zona con
 * su centro y capital opcional. No carga entidades.
 */
public record ProvinceView(String code, String name, String communityCode, String communityName, Long zoneId,
                           String zoneName, String centerCode, String centerName, String capitalCode,
                           String capitalName) {

    Province toProvince() {
        MunicipalityRef capital = capitalCode == null ? null
                : new MunicipalityRef(new MunicipalityCode(capitalCode), capitalName);
        return new Province(new ProvinceCode(code), name,
                new AutonomousCommunity(new CommunityCode(communityCode), communityName),
                new LogisticZone(zoneId, zoneName, new MunicipalityRef(new MunicipalityCode(centerCode), centerName)),
                capital);
    }
}
