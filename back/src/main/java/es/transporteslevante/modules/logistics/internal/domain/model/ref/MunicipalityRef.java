package es.transporteslevante.modules.logistics.internal.domain.model.ref;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.TerritorialName;

/**
 * Referencia ligera a un municipio: identidad y nombre, sin su provincia.
 */
public record MunicipalityRef(MunicipalityCode code, String name, Long id) {

    public MunicipalityRef {
        Objects.requireNonNull(code).requirePeninsular();
        name = TerritorialName.normalize(name);
    }
}
