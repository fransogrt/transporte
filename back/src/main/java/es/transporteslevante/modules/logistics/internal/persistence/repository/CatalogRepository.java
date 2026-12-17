package es.transporteslevante.modules.logistics.internal.persistence.repository;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;

import org.hibernate.Session;
import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.detail.CommunityDetail;
import es.transporteslevante.modules.logistics.internal.domain.model.detail.ProvinceDetail;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.AutonomousCommunityEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.LogisticZoneEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.MunicipalityEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.ProvinceEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.CommunityView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceRefView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ZoneView;

/**
 * Repositorio del catálogo sobre JPA. Las entidades viven únicamente en el
 * subpaquete {@code entity}: las lecturas devuelven proyecciones o modelos de
 * dominio con sus referencias ya resueltas, nunca entidades ni proxies. Las
 * escrituras se vuelcan antes de devolver para que la base de datos responda
 * dentro de la operación.
 */
@Repository
public class CatalogRepository {

    private static final String DTO = "es.transporteslevante.modules.logistics.internal.domain.dto.";
    private static final String VIEWS = "es.transporteslevante.modules.logistics.internal.persistence.repository.view.";

    private static final String COMMUNITIES = """
            SELECT NEW %sCommunityResponse(c.code, c.name)
            FROM AutonomousCommunityEntity c ORDER BY c.code
            """.formatted(DTO);

    private static final String COMMUNITY = """
            SELECT NEW %sCommunityView(c.code, c.name)
            FROM AutonomousCommunityEntity c WHERE c.code = :code
            """.formatted(VIEWS);

    private static final String PROVINCE_LISTING = """
            SELECT NEW %sProvinceResponse(p.code, p.name, p.community.code, p.zone.id, p.capitalCode,
                   p.zone.center.code)
            FROM ProvinceEntity p
            """.formatted(DTO);

    /** Cabecera de provincia con los nombres de sus referencias, sin cargar entidades. */
    private static final String PROVINCE_HEADER = """
            SELECT NEW %sProvinceView(p.code, p.name, c.code, c.name, z.id, z.name, k.code, k.name,
                   m.code, m.name)
            FROM ProvinceEntity p JOIN p.community c JOIN p.zone z JOIN z.center k LEFT JOIN p.capital m
            """.formatted(VIEWS);

    private static final String PROVINCE_REF = """
            SELECT NEW %sProvinceRefView(p.code, p.name)
            FROM ProvinceEntity p WHERE p.code = :code
            """.formatted(VIEWS);

    private static final String MUNICIPALITIES = """
            SELECT NEW %sMunicipalityView(m.code, m.name)
            FROM MunicipalityEntity m WHERE m.province.code = :province ORDER BY m.code
            """.formatted(VIEWS);

    private static final String MUNICIPALITY = """
            SELECT NEW %sMunicipalityResponse(m.code, m.name, m.province.code)
            FROM MunicipalityEntity m WHERE m.code = :code
            """.formatted(DTO);

    private static final String MUNICIPALITY_REF = """
            SELECT NEW %sMunicipalityView(m.code, m.name)
            FROM MunicipalityEntity m WHERE m.code = :code
            """.formatted(VIEWS);

    private static final String ZONE_HEADER = """
            SELECT NEW %sZoneView(z.id, z.name, k.code, k.name)
            FROM LogisticZoneEntity z JOIN z.center k
            """.formatted(VIEWS);

    /**
     * El código se guarda en ascii y la búsqueda llega en Unicode: la columna se
     * convierte para compararlas, y LOCATE evita que la búsqueda admita comodines.
     * No tiene equivalente en JPQL, así que el listado paginado es una consulta nativa.
     */
    private static final String MUNICIPALITY_FILTER = """
            FROM municipalities
            WHERE (:province IS NULL OR province_code = :province)
                AND (:search IS NULL OR LOCATE(:search, name) > 0
                    OR LOCATE(:search, CONVERT(code USING utf8mb4)) > 0)
            """;

    @PersistenceContext
    private EntityManager em;

    public List<CommunityResponse> communities() {
        return em.createQuery(COMMUNITIES, CommunityResponse.class).getResultList();
    }

    public Optional<AutonomousCommunity> community(CommunityCode code) {
        return em.createQuery(COMMUNITY, CommunityView.class).setParameter("code", code.value())
                .setMaxResults(1).getResultList().stream().map(CommunityView::toCommunity).findFirst();
    }

    /** Comunidad con sus provincias; vacía si la comunidad no existe. */
    public Optional<CommunityDetail> communityDetail(CommunityCode code) {
        return community(code).map(community -> new CommunityDetail(community, provincesOf(community.code())));
    }

    public List<ProvinceResponse> provinces(String communityCode) {
        var query = em.createQuery(PROVINCE_LISTING
                + (communityCode == null ? "" : "WHERE p.community.code = :community ") + "ORDER BY p.code",
                ProvinceResponse.class);
        return communityCode == null ? query.getResultList()
                : query.setParameter("community", communityCode).getResultList();
    }

    public Optional<Province> province(ProvinceCode code) {
        return em.createQuery(PROVINCE_HEADER + "WHERE p.code = :code", ProvinceView.class)
                .setParameter("code", code.value()).setMaxResults(1).getResultList().stream()
                .map(ProvinceView::toProvince).findFirst();
    }

    /** Provincia con todos sus municipios; vacía si la provincia no existe. */
    public Optional<ProvinceDetail> provinceDetail(ProvinceCode code) {
        return province(code).map(province -> new ProvinceDetail(province, municipalitiesOf(province)));
    }

    public Optional<ProvinceRef> provinceRef(ProvinceCode code) {
        return em.createQuery(PROVINCE_REF, ProvinceRefView.class).setParameter("code", code.value())
                .setMaxResults(1).getResultList().stream().map(ProvinceRefView::toRef).findFirst();
    }

    public Optional<MunicipalityRef> municipalityRef(MunicipalityCode code) {
        return em.createQuery(MUNICIPALITY_REF, MunicipalityView.class).setParameter("code", code.value())
                .setMaxResults(1).getResultList().stream().map(MunicipalityView::toRef).findFirst();
    }

    public Optional<MunicipalityResponse> municipality(String code) {
        return em.createQuery(MUNICIPALITY, MunicipalityResponse.class).setParameter("code", code)
                .setMaxResults(1).getResultList().stream().findFirst();
    }

    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size) {
        Session session = em.unwrap(Session.class);
        long total = ((Number) session.createNativeQuery("SELECT COUNT(*) " + MUNICIPALITY_FILTER)
                .setParameter("province", provinceCode, String.class).setParameter("search", search, String.class)
                .getSingleResult()).longValue();
        List<Tuple> rows = session.createNativeQuery("SELECT code, name, province_code " + MUNICIPALITY_FILTER
                + "ORDER BY code LIMIT :size OFFSET :offset", Tuple.class)
                .setParameter("province", provinceCode, String.class).setParameter("search", search, String.class)
                .setParameter("size", size).setParameter("offset", (long) page * size).getResultList();
        List<MunicipalityResponse> items = rows.stream()
                .map(row -> new MunicipalityResponse(row.get("code", String.class), row.get("name", String.class),
                        row.get("province_code", String.class)))
                .toList();
        return new MunicipalityPage(items, page, size, total);
    }

    public List<LogisticZone> zones() {
        return em.createQuery(ZONE_HEADER + "ORDER BY z.id", ZoneView.class).getResultList().stream()
                .map(ZoneView::toZone).toList();
    }

    public Optional<LogisticZone> zone(long id) {
        return em.createQuery(ZONE_HEADER + "WHERE z.id = :id", ZoneView.class).setParameter("id", id)
                .setMaxResults(1).getResultList().stream().map(ZoneView::toZone).findFirst();
    }

    public Optional<AutonomousCommunity> lockCommunity(CommunityCode code) {
        return Optional.ofNullable(em.find(AutonomousCommunityEntity.class, code.value(), LockModeType.PESSIMISTIC_WRITE))
                .map(AutonomousCommunityEntity::toDomain);
    }

    public void insertCommunity(AutonomousCommunity community) {
        em.persist(AutonomousCommunityEntity.from(community));
        em.flush();
    }

    public void renameCommunity(AutonomousCommunity community) {
        locked(AutonomousCommunityEntity.class, community.code().value()).rename(community.name());
        em.flush();
    }

    public int deleteCommunity(String code) {
        return em.createQuery("DELETE FROM AutonomousCommunityEntity c WHERE c.code = :code")
                .setParameter("code", code).executeUpdate();
    }

    /** Bloquea la fila de la provincia y lee su cabecera con las referencias resueltas. */
    public Optional<Province> lockProvince(ProvinceCode code) {
        if (em.find(ProvinceEntity.class, code.value(), LockModeType.PESSIMISTIC_WRITE) == null) {
            return Optional.empty();
        }
        return province(code);
    }

    public void insertProvince(Province province) {
        em.persist(ProvinceEntity.from(province, communityOf(province), zoneOf(province)));
        em.flush();
    }

    public void updateProvince(Province province) {
        locked(ProvinceEntity.class, province.code().value())
                .update(province, communityOf(province), zoneOf(province));
        em.flush();
    }

    public int deleteProvince(String code) {
        return em.createQuery("DELETE FROM ProvinceEntity p WHERE p.code = :code").setParameter("code", code)
                .executeUpdate();
    }

    public Optional<Municipality> lockMunicipality(MunicipalityCode code) {
        return Optional.ofNullable(em.find(MunicipalityEntity.class, code.value(), LockModeType.PESSIMISTIC_WRITE))
                .map(MunicipalityEntity::toDomain);
    }

    public void insertMunicipality(Municipality municipality) {
        em.persist(MunicipalityEntity.from(municipality,
                em.getReference(ProvinceEntity.class, municipality.province().code().value())));
        em.flush();
    }

    public void renameMunicipality(Municipality municipality) {
        locked(MunicipalityEntity.class, municipality.code().value()).rename(municipality.name());
        em.flush();
    }

    public int deleteMunicipality(String code) {
        return em.createQuery("DELETE FROM MunicipalityEntity m WHERE m.code = :code").setParameter("code", code)
                .executeUpdate();
    }

    private List<Province> provincesOf(CommunityCode community) {
        return em.createQuery(PROVINCE_HEADER + "WHERE c.code = :community ORDER BY p.code", ProvinceView.class)
                .setParameter("community", community.value()).getResultList().stream().map(ProvinceView::toProvince)
                .toList();
    }

    private List<Municipality> municipalitiesOf(Province province) {
        ProvinceRef ref = new ProvinceRef(province.code(), province.name());
        return em.createQuery(MUNICIPALITIES, MunicipalityView.class)
                .setParameter("province", province.code().value()).getResultList().stream()
                .map(view -> view.toMunicipality(ref)).toList();
    }

    /** Referencias de una provincia; se obtienen sin consultar la base. */
    private AutonomousCommunityEntity communityOf(Province province) {
        return em.getReference(AutonomousCommunityEntity.class, province.community().code().value());
    }

    private LogisticZoneEntity zoneOf(Province province) {
        return em.getReference(LogisticZoneEntity.class, province.zone().id());
    }

    /** Fila ya bloqueada por la operación que llama. */
    private <T> T locked(Class<T> type, Object id) {
        return Objects.requireNonNull(em.find(type, id), "La fila debe estar bloqueada por la operación");
    }
}
