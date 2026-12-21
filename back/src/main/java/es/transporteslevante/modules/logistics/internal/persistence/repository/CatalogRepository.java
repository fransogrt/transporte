package es.transporteslevante.modules.logistics.internal.persistence.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityDetail;
import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceDetail;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
import es.transporteslevante.modules.logistics.internal.persistence.dao.CommunityDao;
import es.transporteslevante.modules.logistics.internal.persistence.dao.MunicipalityDao;
import es.transporteslevante.modules.logistics.internal.persistence.dao.ProvinceDao;
import es.transporteslevante.modules.logistics.internal.persistence.dao.ZoneDao;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.AutonomousCommunityEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.LogisticZoneEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.MunicipalityEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.ProvinceEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.CommunityListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.CommunityView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceRefView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ZoneView;

/**
 * Repositorio del catálogo. No contiene consultas: las sentencias y el acceso
 * a JPA viven en los DAO de {@code persistence/dao/}, uno por tabla, que este
 * repositorio llama. Combina sus resultados y los convierte a modelos de
 * dominio o a records de respuesta; nunca expone entidades ni proxies. Solo
 * entrega una proyección sin convertir, {@link #municipalityListing}, que da al
 * servicio los hechos de eliminación de un municipio. Una lectura que necesita
 * varias sentencias —abrir un territorio o bloquear su fila y leer su
 * cabecera— es una llamada por sentencia, sin una consulta por cada fila.
 */
@Repository
public class CatalogRepository {

    private final CommunityDao communityDao;
    private final ProvinceDao provinceDao;
    private final MunicipalityDao municipalityDao;
    private final ZoneDao zoneDao;

    public CatalogRepository(CommunityDao communityDao, ProvinceDao provinceDao, MunicipalityDao municipalityDao,
                             ZoneDao zoneDao) {
        this.communityDao = communityDao;
        this.provinceDao = provinceDao;
        this.municipalityDao = municipalityDao;
        this.zoneDao = zoneDao;
    }

    public List<CommunityResponse> communities() {
        return communityDao.listListing().stream().map(CommunityListingView::toResponse).toList();
    }

    /** Comunidad del listado, con su recuento; vacía si no existe. */
    public Optional<CommunityResponse> communityListing(String code) {
        return communityDao.findListing(code).map(CommunityListingView::toResponse);
    }

    public Optional<AutonomousCommunity> community(CommunityCode code) {
        return communityDao.find(code.value()).map(CommunityView::toCommunity);
    }

    /** Comunidad con sus provincias, en dos sentencias; vacía si la comunidad no existe. */
    public Optional<CommunityDetail> communityDetail(CommunityCode code) {
        return community(code).map(community -> new CommunityDetail(community, provincesOf(community.code())));
    }

    public List<ProvinceResponse> provinces(String communityCode) {
        return provinceDao.listListing(communityCode).stream().map(ProvinceListingView::toResponse).toList();
    }

    /** Provincia del listado, con su recuento; vacía si no existe. */
    public Optional<ProvinceResponse> provinceListing(String code) {
        return provinceDao.findListing(code).map(ProvinceListingView::toResponse);
    }

    public Optional<Province> province(ProvinceCode code) {
        return provinceDao.find(code.value()).map(ProvinceView::toProvince);
    }

    /** Provincia con todos sus municipios, en dos sentencias; vacía si la provincia no existe. */
    public Optional<ProvinceDetail> provinceDetail(ProvinceCode code) {
        return province(code).map(province -> new ProvinceDetail(province, municipalitiesOf(province)));
    }

    public Optional<ProvinceRef> provinceRef(ProvinceCode code) {
        return provinceDao.findReference(code.value()).map(ProvinceRefView::toRef);
    }

    public Optional<MunicipalityRef> municipalityRef(MunicipalityCode code, Long id) {
        return municipalityDao.findByCode(code.value(), id).map(MunicipalityView::toRef);
    }

    /** Municipio con los hechos de su eliminación; vacío si no existe. */
    public Optional<MunicipalityListingView> municipalityListing(String code, Long id) {
        return municipalityDao.findListing(code, id);
    }

    /** Página de municipios: una sentencia para el recuento y otra para las filas. */
    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size,
                                           MunicipalityOrder order) {
        long total = municipalityDao.count(provinceCode, search);
        List<MunicipalityResponse> items = municipalityDao.page(provinceCode, search, page, size, order).stream()
                .map(MunicipalityListingView::toResponse).toList();
        return new MunicipalityPage(items, page, size, total);
    }

    /** Todos los municipios de una provincia con los hechos de su eliminación, en una sentencia. */
    public List<MunicipalityResponse> municipalitiesOfProvince(String provinceCode) {
        return municipalityDao.listListingOfProvince(provinceCode).stream()
                .map(MunicipalityListingView::toResponse).toList();
    }

    public List<LogisticZone> zones() {
        return zoneDao.list().stream().map(ZoneView::toZone).toList();
    }

    public Optional<LogisticZone> zone(long id) {
        return zoneDao.find(id).map(ZoneView::toZone);
    }

    public Optional<AutonomousCommunity> lockCommunity(CommunityCode code) {
        return communityDao.findForUpdate(code.value()).map(AutonomousCommunityEntity::toDomain);
    }

    public void insertCommunity(AutonomousCommunity community) {
        communityDao.insert(AutonomousCommunityEntity.from(community));
    }

    public void renameCommunity(AutonomousCommunity community) {
        communityDao.rename(community.code().value(), community.name());
    }

    public int deleteCommunity(String code) {
        return communityDao.delete(code);
    }

    /** Bloquea la fila de la provincia y lee su cabecera con las referencias resueltas. */
    public Optional<Province> lockProvince(ProvinceCode code) {
        if (provinceDao.findForUpdate(code.value()).isEmpty()) {
            return Optional.empty();
        }
        return province(code);
    }

    public void insertProvince(Province province) {
        provinceDao.insert(ProvinceEntity.from(province, communityOf(province), zoneOf(province)));
    }

    public void updateProvince(Province province) {
        provinceDao.update(province.code().value(), province, communityOf(province), zoneOf(province));
    }

    /** Retira la capital de una provincia ya bloqueada por la operación que llama. */
    public void clearCapital(ProvinceCode code) {
        provinceDao.clearCapital(code.value());
    }

    public int deleteProvince(String code) {
        return provinceDao.delete(code);
    }

    public Optional<Municipality> lockMunicipality(MunicipalityCode code, Long id) {
        return municipalityDao.findForUpdate(code.value(), id).map(MunicipalityEntity::toDomain);
    }

    public Long insertMunicipality(Municipality municipality) {
        var entity = MunicipalityEntity.from(municipality, provinceDao.reference(municipality.province().code().value()));
        municipalityDao.insert(entity, municipality.code().value());
        return entity.getId();
    }

    public void updateMunicipality(Municipality municipality) {
        municipalityDao.update(municipality, provinceDao.reference(municipality.province().code().value()));
    }

    public int deleteMunicipality(String code, Long id) {
        return municipalityDao.delete(code, id);
    }

    private List<Province> provincesOf(CommunityCode community) {
        return provinceDao.listHeadersOfCommunity(community.value()).stream().map(ProvinceView::toProvince).toList();
    }

    private List<Municipality> municipalitiesOf(Province province) {
        ProvinceRef ref = new ProvinceRef(province.code(), province.name());
        return municipalityDao.listOfProvince(province.code().value()).stream()
                .map(view -> view.toMunicipality(ref)).toList();
    }

    /** Referencias de una provincia; el DAO las obtiene sin consultar la base. */
    private AutonomousCommunityEntity communityOf(Province province) {
        return communityDao.reference(province.community().code().value());
    }

    private LogisticZoneEntity zoneOf(Province province) {
        return zoneDao.reference(province.zone().id());
    }
}
