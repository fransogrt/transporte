package es.transporteslevante.modules.logistics.internal.domain.service;

import java.util.List;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityDetail;
import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceDetail;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;

/**
 * Operaciones del catálogo territorial. Las que expone el controlador las
 * consume un caso de uso de {@code internal/application/usecase/}, que delimita la
 * transacción; {@code communityDetail} y {@code provinceDetail} no tienen
 * endpoint ni caso de uso. La interfaz no lleva anotaciones de Spring ni
 * delimita transacciones: quien la llama debe aportarlas.
 */
public interface CatalogService {

    List<CommunityResponse> communities();

    CommunityResponse community(String code);

    /** Abre una comunidad: la devuelve con sus provincias, sin cargar municipios. */
    CommunityDetail communityDetail(String code);

    CommunityResponse createCommunity(String code, String name);

    CommunityResponse renameCommunity(String code, String name);

    void deleteCommunity(String code);

    List<ProvinceResponse> provinces(String communityCode);

    ProvinceResponse province(String code);

    ProvinceResponse createProvince(String code, String name, String communityCode, long zoneId);

    /**
     * Cambia los campos indicados. Una capital asignada solo se sustituye por
     * otro municipio de la propia provincia: no se retira.
     */
    ProvinceResponse updateProvince(String code, String name, String communityCode, Long zoneId,
                                    boolean updateCapital, String capitalCode, Long capitalId);

    void deleteProvince(String code);

    MunicipalityPage municipalities(String provinceCode, String search, int page, int size,
                                    MunicipalityOrder order);

    /** Abre una provincia: la devuelve con todos sus municipios, sin paginar. */
    ProvinceDetail provinceDetail(String code);

    /** Municipios completos de una provincia con la forma del contrato HTTP; la provincia debe existir. */
    List<MunicipalityResponse> provinceMunicipalities(String code);

    MunicipalityResponse municipality(String code, Long id);

    MunicipalityResponse createMunicipality(String code, String name, String provinceCode);

    MunicipalityResponse updateMunicipality(String code, String name, String provinceCode, Long id);

    /**
     * Elimina un municipio. Con {@code allowLastCapital} la baja es excepcional:
     * también elimina la capital cuando es el último municipio de su provincia,
     * retirando la capital en la misma transacción.
     */
    void deleteMunicipality(String code, boolean allowLastCapital, Long id);

    List<LogisticZoneResponse> zones();
}
