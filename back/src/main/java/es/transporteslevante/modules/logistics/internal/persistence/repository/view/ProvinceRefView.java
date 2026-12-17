package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;

/**
 * Proyección de la referencia ligera a una provincia: identidad y nombre.
 */
public record ProvinceRefView(String code, String name) {

    public ProvinceRef toRef() {
        return new ProvinceRef(new ProvinceCode(code), name);
    }
}
