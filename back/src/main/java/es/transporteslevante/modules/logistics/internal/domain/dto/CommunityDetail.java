package es.transporteslevante.modules.logistics.internal.domain.dto;

import java.util.List;
import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;

/**
 * Detalle por nivel: una comunidad abierta con sus provincias. Es un record de
 * datos, no un modelo del dominio. La lista vacía significa que no tiene
 * ninguna, nunca que se omitiera la consulta. Cada provincia lleva referencias
 * ligeras a su zona y a su capital, sin cargar los municipios.
 */
public record CommunityDetail(AutonomousCommunity community, List<Province> provinces) {

    public CommunityDetail {
        Objects.requireNonNull(community);
        provinces = List.copyOf(provinces);
        CommunityCode code = community.code();
        if (provinces.stream().anyMatch(province -> !province.community().code().equals(code))) {
            throw new InvalidTerritory("Las provincias deben pertenecer a la comunidad.");
        }
    }
}
