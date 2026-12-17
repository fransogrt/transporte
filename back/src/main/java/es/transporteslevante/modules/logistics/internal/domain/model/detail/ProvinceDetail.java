package es.transporteslevante.modules.logistics.internal.domain.model.detail;

import java.util.List;
import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;

/**
 * Provincia abierta con sus municipios. La lista es completa: no es una página
 * parcial del mantenimiento. La lista vacía significa que no tiene ninguno,
 * nunca que se omitiera la consulta.
 */
public record ProvinceDetail(Province province, List<Municipality> municipalities) {

    public ProvinceDetail {
        Objects.requireNonNull(province);
        municipalities = List.copyOf(municipalities);
        ProvinceCode code = province.code();
        if (municipalities.stream().anyMatch(municipality -> !municipality.province().code().equals(code))) {
            throw new InvalidTerritory("Los municipios deben pertenecer a la provincia.");
        }
    }
}
