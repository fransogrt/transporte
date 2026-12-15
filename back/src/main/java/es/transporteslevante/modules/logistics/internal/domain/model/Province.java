package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;

public record Province(ProvinceCode code, String name, CommunityCode communityCode, long zoneId,
                       MunicipalityCode capitalCode) {

    public Province {
        Objects.requireNonNull(code).requirePeninsular();
        Objects.requireNonNull(communityCode).requirePeninsular();
        name = TerritorialName.normalize(name);
        LogisticZone.validateId(zoneId);
        if (capitalCode != null && !capitalCode.belongsTo(code)) {
            throw new InvalidTerritory("La capital debe ser un municipio de la propia provincia.");
        }
    }

    public static Province create(ProvinceCode code, String name, CommunityCode communityCode, long zoneId) {
        return new Province(code, name, communityCode, zoneId, null);
    }

    public Province changeDetails(String name, CommunityCode communityCode, long zoneId) {
        return new Province(code, name, communityCode, zoneId, capitalCode);
    }

    public Province changeCapital(MunicipalityCode capital) {
        return new Province(code, name, communityCode, zoneId, capital);
    }
}
