package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.TerritorialName;

public record LogisticZone(long id, String name, MunicipalityRef center) {

    public LogisticZone {
        validateId(id);
        name = TerritorialName.normalize(name);
        Objects.requireNonNull(center);
    }

    public static long validateId(long id) {
        if (id <= 0) {
            throw new InvalidTerritory("El identificador de zona debe ser un entero positivo.");
        }
        return id;
    }
}
