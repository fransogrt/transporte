package es.transporteslevante.modules.logistics.internal.persistence.repository;

import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.ProvinceRef;

/**
 * Proyección de la referencia ligera a una provincia: identidad y nombre.
 */
public record ProvinceRefView(String code, String name) {

    ProvinceRef toRef() {
        return new ProvinceRef(new ProvinceCode(code), name);
    }
}
