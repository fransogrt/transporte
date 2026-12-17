package es.transporteslevante.modules.logistics.internal.persistence.repository;

import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ProvinceRef;

/**
 * Proyección de un municipio: identidad y nombre. La provincia se conoce o no se
 * necesita, así que el mapeo la recibe como referencia ligera.
 */
public record MunicipalityView(String code, String name) {

    MunicipalityRef toRef() {
        return new MunicipalityRef(new MunicipalityCode(code), name);
    }

    Municipality toMunicipality(ProvinceRef province) {
        return new Municipality(new MunicipalityCode(code), name, province);
    }
}
