package es.transporteslevante.modules.logistics.internal.application;

import java.util.List;
import java.util.Set;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.application.CatalogData.Community;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.LogisticZone;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.Municipality;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.Province;
import es.transporteslevante.modules.logistics.internal.persistence.CatalogRepository;

@Service
@Transactional(readOnly = true)
public class CatalogService {

    private static final Set<String> EXCLUDED_COMMUNITIES = Set.of("04", "05", "18", "19");
    private static final Set<String> EXCLUDED_PROVINCES = Set.of("07", "35", "38", "51", "52");

    private final CatalogRepository catalog;

    public CatalogService(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    public List<Community> communities() {
        return catalog.communities();
    }

    public Community community(String code) {
        return catalog.community(code).orElseThrow(CatalogException::missing);
    }

    @Transactional
    public Community createCommunity(String code, String name) {
        requirePeninsular(code, EXCLUDED_COMMUNITIES);
        catalog.insertCommunity(code, name);
        return new Community(code, name);
    }

    @Transactional
    public Community renameCommunity(String code, String name) {
        catalog.renameCommunity(code, name);
        return community(code);
    }

    @Transactional
    public void deleteCommunity(String code) {
        requireDeleted(catalog.deleteCommunity(code));
    }

    public List<Province> provinces(String communityCode) {
        return catalog.provinces(communityCode);
    }

    public Province province(String code) {
        return catalog.province(code).orElseThrow(CatalogException::missing);
    }

    @Transactional
    public Province createProvince(String code, String name, String communityCode, long zoneId) {
        requirePeninsular(code, EXCLUDED_PROVINCES);
        validateProvinceReferences(communityCode, zoneId);
        catalog.insertProvince(code, name, communityCode, zoneId);
        return province(code);
    }

    @Transactional
    public Province updateProvince(String code, String name, String communityCode, Long zoneId,
                                   boolean updateCapital, String capitalCode) {
        Province current = catalog.lockProvince(code).orElseThrow(CatalogException::missing);
        String nextName = name == null ? current.name() : name;
        String nextCommunity = communityCode == null ? current.communityCode() : communityCode;
        long nextZone = zoneId == null ? current.zoneId() : zoneId;
        String nextCapital = updateCapital ? capitalCode : current.capitalCode();
        validateProvinceReferences(nextCommunity, nextZone);
        if (nextCapital != null && catalog.municipality(nextCapital)
                .filter(municipality -> municipality.provinceCode().equals(code)).isEmpty()) {
            throw CatalogException.invalid("La capital debe ser un municipio de la propia provincia.");
        }
        catalog.updateProvince(code, nextName, nextCommunity, nextZone, nextCapital);
        return province(code);
    }

    @Transactional
    public void deleteProvince(String code) {
        requireDeleted(catalog.deleteProvince(code));
    }

    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size) {
        return catalog.municipalities(provinceCode, search, page, size);
    }

    public Municipality municipality(String code) {
        return catalog.municipality(code).orElseThrow(CatalogException::missing);
    }

    @Transactional
    public Municipality createMunicipality(String code, String name, String provinceCode) {
        requirePeninsular(provinceCode, EXCLUDED_PROVINCES);
        if (!code.startsWith(provinceCode) || catalog.province(provinceCode).isEmpty()) {
            throw CatalogException.invalid("El código del municipio debe empezar por el de su provincia existente.");
        }
        catalog.insertMunicipality(code, name, provinceCode);
        return new Municipality(code, name, provinceCode);
    }

    @Transactional
    public Municipality renameMunicipality(String code, String name) {
        catalog.renameMunicipality(code, name);
        return municipality(code);
    }

    @Transactional
    public void deleteMunicipality(String code) {
        requireDeleted(catalog.deleteMunicipality(code));
    }

    public List<LogisticZone> zones() {
        return catalog.zones();
    }

    private void validateProvinceReferences(String communityCode, long zoneId) {
        if (catalog.community(communityCode).isEmpty()) {
            throw CatalogException.invalid("La comunidad indicada no existe.");
        }
        if (!catalog.zoneExists(zoneId)) {
            throw CatalogException.invalid("La zona indicada no existe.");
        }
    }

    private static void requirePeninsular(String code, Set<String> excludedCodes) {
        if (excludedCodes.contains(code)) {
            throw CatalogException.invalid("El territorio queda fuera de la cobertura peninsular.");
        }
    }

    private static void requireDeleted(int affected) {
        if (affected == 0) {
            throw CatalogException.missing();
        }
    }
}
