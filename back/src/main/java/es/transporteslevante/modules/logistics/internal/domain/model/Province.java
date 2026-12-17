package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;

public record Province(ProvinceCode code, String name, AutonomousCommunity community, LogisticZone zone,
                       MunicipalityRef capital) {

    public Province {
        Objects.requireNonNull(code).requirePeninsular();
        name = TerritorialName.normalize(name);
        Objects.requireNonNull(community);
        Objects.requireNonNull(zone);
        if (capital != null && !capital.code().belongsTo(code)) {
            throw new InvalidTerritory("La capital debe ser un municipio de la propia provincia.");
        }
    }

    public static Province create(ProvinceCode code, String name, AutonomousCommunity community, LogisticZone zone) {
        return new Province(code, name, community, zone, null);
    }

    public Province changeDetails(String name, AutonomousCommunity community, LogisticZone zone) {
        return new Province(code, name, community, zone, capital);
    }

    public Province changeCapital(MunicipalityRef capital) {
        return new Province(code, name, community, zone, capital);
    }
}
