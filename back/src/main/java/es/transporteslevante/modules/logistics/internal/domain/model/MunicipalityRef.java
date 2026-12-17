package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;

/**
 * Referencia ligera a un municipio: identidad y nombre, sin su provincia.
 */
public record MunicipalityRef(MunicipalityCode code, String name) {

    public MunicipalityRef {
        Objects.requireNonNull(code).requirePeninsular();
        name = TerritorialName.normalize(name);
    }
}
