package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;

/**
 * Referencia ligera a una provincia: identidad y nombre, sin sus municipios.
 */
public record ProvinceRef(ProvinceCode code, String name) {

    public ProvinceRef {
        Objects.requireNonNull(code).requirePeninsular();
        name = TerritorialName.normalize(name);
    }
}
