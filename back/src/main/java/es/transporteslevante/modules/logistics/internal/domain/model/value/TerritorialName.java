package es.transporteslevante.modules.logistics.internal.domain.model.value;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;

public final class TerritorialName {

    private TerritorialName() {
    }

    public static String normalize(String value) {
        if (value == null || value.isBlank() || value.codePointCount(0, value.length()) > 200) {
            throw new InvalidTerritory("El nombre es obligatorio y admite como máximo 200 caracteres.");
        }
        return value.strip();
    }
}
