package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;

/**
 * Proyección de un municipio: identidad y nombre. La provincia se conoce o no se
 * necesita, así que el mapeo la recibe como referencia ligera.
 */
public record MunicipalityView(String code, String name, Long id) {

    public MunicipalityRef toRef() {
        return new MunicipalityRef(new MunicipalityCode(code), name, id);
    }

    public Municipality toMunicipality(ProvinceRef province) {
        return new Municipality(new MunicipalityCode(code), name, province, id);
    }
}
