package es.transporteslevante.modules.logistics.internal.domain.service.impl;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;
import es.transporteslevante.modules.logistics.internal.persistence.repository.CatalogRepository;

/**
 * Implementación de {@link CatalogService}. Delimita las transacciones y es la
 * única clase de {@code domain/} que depende de la persistencia.
 */
@Service
@Transactional(readOnly = true)
public class CatalogServiceImpl implements CatalogService {

    private final CatalogRepository catalog;

    public CatalogServiceImpl(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    @Override
    public List<CommunityResponse> communities() {
        return catalog.communities();
    }

    @Override
    public CommunityResponse community(String code) {
        return catalog.community(code).orElseThrow(CatalogException::missing);
    }

    @Override
    @Transactional
    public CommunityResponse createCommunity(String code, String name) {
        var community = new AutonomousCommunity(new CommunityCode(code), name);
        catalog.insertCommunity(community);
        return new CommunityResponse(community.code().value(), community.name());
    }

    @Override
    @Transactional
    public CommunityResponse renameCommunity(String code, String name) {
        var updated = catalog.lockCommunity(new CommunityCode(code)).orElseThrow(CatalogException::missing).rename(name);
        catalog.renameCommunity(updated);
        return new CommunityResponse(updated.code().value(), updated.name());
    }

    @Override
    @Transactional
    public void deleteCommunity(String code) {
        requireDeleted(catalog.deleteCommunity(code));
    }

    @Override
    public List<ProvinceResponse> provinces(String communityCode) {
        return catalog.provinces(communityCode);
    }

    @Override
    public ProvinceResponse province(String code) {
        return catalog.province(code).orElseThrow(CatalogException::missing);
    }

    @Override
    @Transactional
    public ProvinceResponse createProvince(String code, String name, String communityCode, long zoneId) {
        Province province = Province.create(new ProvinceCode(code), name, new CommunityCode(communityCode), zoneId);
        validateProvinceReferences(province);
        catalog.insertProvince(province);
        return province(code);
    }

    @Override
    @Transactional
    public ProvinceResponse updateProvince(String code, String name, String communityCode, Long zoneId,
                                           boolean updateCapital, String capitalCode) {
        Province current = catalog.lockProvince(new ProvinceCode(code)).orElseThrow(CatalogException::missing);
        Province updated = current.changeDetails(name == null ? current.name() : name,
                communityCode == null ? current.communityCode() : new CommunityCode(communityCode),
                zoneId == null ? current.zoneId() : zoneId);
        if (updateCapital) {
            updated = updated.changeCapital(capitalCode == null ? null : new MunicipalityCode(capitalCode));
        }
        validateProvinceReferences(updated);
        catalog.updateProvince(updated);
        return province(code);
    }

    @Override
    @Transactional
    public void deleteProvince(String code) {
        requireDeleted(catalog.deleteProvince(code));
    }

    @Override
    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size) {
        return catalog.municipalities(provinceCode, search, page, size);
    }

    @Override
    public List<MunicipalityResponse> provinceMunicipalities(String code) {
        province(code);
        return catalog.provinceMunicipalities(code);
    }

    @Override
    public MunicipalityResponse municipality(String code) {
        return catalog.municipality(code).orElseThrow(CatalogException::missing);
    }

    @Override
    @Transactional
    public MunicipalityResponse createMunicipality(String code, String name, String provinceCode) {
        var municipality = new Municipality(new MunicipalityCode(code), name, new ProvinceCode(provinceCode));
        if (catalog.province(municipality.provinceCode().value()).isEmpty()) {
            throw CatalogException.invalid("El código del municipio debe empezar por el de su provincia existente.");
        }
        catalog.insertMunicipality(municipality);
        return new MunicipalityResponse(municipality.code().value(), municipality.name(), municipality.provinceCode().value());
    }

    @Override
    @Transactional
    public MunicipalityResponse renameMunicipality(String code, String name) {
        var updated = catalog.lockMunicipality(new MunicipalityCode(code)).orElseThrow(CatalogException::missing).rename(name);
        catalog.renameMunicipality(updated);
        return new MunicipalityResponse(updated.code().value(), updated.name(), updated.provinceCode().value());
    }

    @Override
    @Transactional
    public void deleteMunicipality(String code) {
        requireDeleted(catalog.deleteMunicipality(code));
    }

    @Override
    public List<LogisticZoneResponse> zones() {
        return catalog.zones().stream()
                .map(zone -> new LogisticZoneResponse(zone.id(), zone.name(), zone.centerCode().value()))
                .toList();
    }

    private void validateProvinceReferences(Province province) {
        if (catalog.community(province.communityCode().value()).isEmpty()) {
            throw CatalogException.invalid("La comunidad indicada no existe.");
        }
        if (!catalog.zoneExists(province.zoneId())) {
            throw CatalogException.invalid("La zona indicada no existe.");
        }
        if (province.capitalCode() != null && catalog.municipality(province.capitalCode().value()).isEmpty()) {
            throw CatalogException.invalid("La capital debe ser un municipio de la propia provincia.");
        }
    }

    private static void requireDeleted(int affected) {
        if (affected == 0) {
            throw CatalogException.missing();
        }
    }
}
