package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;

public record Municipality(MunicipalityCode code, String name, ProvinceRef province) {

    public Municipality {
        Objects.requireNonNull(province);
        if (!Objects.requireNonNull(code).belongsTo(province.code())) {
            throw new InvalidTerritory("El código del municipio debe empezar por el de su provincia existente.");
        }
        name = TerritorialName.normalize(name);
    }

    public Municipality rename(String name) {
        return new Municipality(code, name, province);
    }
}
