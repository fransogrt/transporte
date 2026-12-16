package es.transporteslevante.modules.logistics.internal.domain.service;

import java.util.List;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;

/**
 * Operaciones del catálogo territorial que consume el controlador. No lleva
 * anotaciones de Spring: las transacciones se declaran en la implementación,
 * que es quien recibe el proxy.
 */
public interface CatalogService {

    List<CommunityResponse> communities();

    CommunityResponse community(String code);

    CommunityResponse createCommunity(String code, String name);

    CommunityResponse renameCommunity(String code, String name);

    void deleteCommunity(String code);

    List<ProvinceResponse> provinces(String communityCode);

    ProvinceResponse province(String code);

    ProvinceResponse createProvince(String code, String name, String communityCode, long zoneId);

    ProvinceResponse updateProvince(String code, String name, String communityCode, Long zoneId,
                                    boolean updateCapital, String capitalCode);

    void deleteProvince(String code);

    MunicipalityPage municipalities(String provinceCode, String search, int page, int size);

    List<MunicipalityResponse> provinceMunicipalities(String code);

    MunicipalityResponse municipality(String code);

    MunicipalityResponse createMunicipality(String code, String name, String provinceCode);

    MunicipalityResponse renameMunicipality(String code, String name);

    void deleteMunicipality(String code);

    List<LogisticZoneResponse> zones();
}
