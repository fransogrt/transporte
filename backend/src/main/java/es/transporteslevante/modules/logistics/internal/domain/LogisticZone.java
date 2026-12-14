package es.transporteslevante.modules.logistics.internal.domain;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.IneCode.MunicipalityCode;

public record LogisticZone(long id, String name, MunicipalityCode centerCode) {

    public LogisticZone {
        validateId(id);
        name = TerritorialName.normalize(name);
        Objects.requireNonNull(centerCode).requirePeninsular();
    }

    public static long validateId(long id) {
        if (id <= 0) {
            throw new InvalidTerritory("El identificador de zona debe ser un entero positivo.");
        }
        return id;
    }
}
