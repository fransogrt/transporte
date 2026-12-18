package es.transporteslevante.modules.logistics.internal.persistence.repository;

import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;

import org.hibernate.Session;
import org.hibernate.query.Query;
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
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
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
 * Repositorio del catálogo sobre JPA. Las entidades viven únicamente en el
 * subpaquete {@code entity}: las lecturas devuelven proyecciones o modelos de
 * dominio con sus referencias ya resueltas, nunca entidades ni proxies. Los
 * listados son una sola sentencia que incluye los agregados que necesita la
 * respuesta, sin una consulta por cada fila. Las escrituras se vuelcan antes
 * de devolver para que la base de datos responda dentro de la operación.
 */
@Repository
public class CatalogRepository {

    private static final String VIEWS = "es.transporteslevante.modules.logistics.internal.persistence.repository.view.";

    /** Comunidades con el número de sus provincias leído en la misma sentencia. */
    private static final String COMMUNITY_LISTING = """
            SELECT NEW %sCommunityListingView(c.code, c.name,
                   (SELECT COUNT(p) FROM ProvinceEntity p WHERE p.community.code = c.code))
            FROM AutonomousCommunityEntity c
            """.formatted(VIEWS);

    private static final String COMMUNITY = """
            SELECT NEW %sCommunityView(c.code, c.name)
            FROM AutonomousCommunityEntity c WHERE c.code = :code
            """.formatted(VIEWS);

    /** Provincias con capital y zona resueltas y el número de sus municipios, sin cargar entidades. */
    private static final String PROVINCE_LISTING = """
            SELECT NEW %sProvinceListingView(p.code, p.name, p.community.code, p.zone.id, p.capitalCode,
                   p.zone.center.code, m.name, z.name,
                   (SELECT COUNT(x) FROM MunicipalityEntity x WHERE x.province.code = p.code))
            FROM ProvinceEntity p JOIN p.zone z LEFT JOIN p.capital m
            """.formatted(VIEWS);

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

    private static final String MUNICIPALITY_REF = """
            SELECT NEW %sMunicipalityView(m.code, m.name)
            FROM MunicipalityEntity m WHERE m.code = :code
            """.formatted(VIEWS);

    private static final String ZONE_HEADER = """
            SELECT NEW %sZoneView(z.id, z.name, k.code, k.name)
            FROM LogisticZoneEntity z JOIN z.center k
            """.formatted(VIEWS);

    /**
     * Municipios con los hechos que deciden su eliminación, leídos en la misma
     * sentencia. Los agregados son subconsultas correlacionadas de la propia fila:
     * ninguna fila dispara una consulta aparte.
     */
    private static final String MUNICIPALITY_FACTS = """
            SELECT m.code AS code, m.name AS name, m.province_code AS province_code,
                   (SELECT COUNT(*) FROM municipalities h WHERE h.province_code = m.province_code) AS hermanos,
                   (SELECT COUNT(*) FROM provinces p WHERE p.capital_code = m.code) AS es_capital,
                   (SELECT z.name FROM logistic_zones z WHERE z.center_code = m.code) AS centro_zona
            FROM municipalities m
            """;

    /**
     * El código se guarda en ascii y la búsqueda llega en Unicode: la columna se
     * convierte para compararlas. LIKE sigue el cotejamiento de la columna, que
     * ignora mayúsculas y tildes; los comodines del término se escapan con
     * {@code !} para que la búsqueda no los admita. No tiene equivalente en JPQL,
     * así que el listado de municipios es una consulta nativa.
     */
    private static final String MUNICIPALITY_FILTER = """
            WHERE (:province IS NULL OR m.province_code = :province)
                AND (:patron IS NULL OR m.name LIKE :patron ESCAPE '!'
                    OR CONVERT(m.code USING utf8mb4) LIKE :patron ESCAPE '!')
            """;

    @PersistenceContext
    private EntityManager em;

    public List<CommunityResponse> communities() {
        return em.createQuery(COMMUNITY_LISTING + "ORDER BY c.code", CommunityListingView.class)
                .getResultList().stream().map(CommunityListingView::toResponse).toList();
    }

    /** Comunidad del listado, con su recuento; vacía si no existe. */
    public Optional<CommunityResponse> communityListing(String code) {
        return em.createQuery(COMMUNITY_LISTING + "WHERE c.code = :code", CommunityListingView.class)
                .setParameter("code", code).setMaxResults(1).getResultList().stream()
                .map(CommunityListingView::toResponse).findFirst();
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
                ProvinceListingView.class);
        return (communityCode == null ? query.getResultList()
                : query.setParameter("community", communityCode).getResultList()).stream()
                .map(ProvinceListingView::toResponse).toList();
    }

    /** Provincia del listado, con su recuento; vacía si no existe. */
    public Optional<ProvinceResponse> provinceListing(String code) {
        return em.createQuery(PROVINCE_LISTING + "WHERE p.code = :code", ProvinceListingView.class)
                .setParameter("code", code).setMaxResults(1).getResultList().stream()
                .map(ProvinceListingView::toResponse).findFirst();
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

    /** Municipio con los hechos de su eliminación; vacío si no existe. */
    public Optional<MunicipalityListingView> municipalityListing(String code) {
        return tuples(MUNICIPALITY_FACTS + "WHERE m.code = :code").setParameter("code", code)
                .setMaxResults(1).getResultList().stream().map(CatalogRepository::toListing).findFirst();
    }

    /** Página de municipios: una sentencia para el recuento y otra para las filas. */
    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size,
                                           MunicipalityOrder order) {
        Session session = em.unwrap(Session.class);
        String patron = patron(search);
        long total = ((Number) session.createNativeQuery("SELECT COUNT(*) FROM municipalities m "
                + MUNICIPALITY_FILTER)
                .setParameter("province", provinceCode, String.class).setParameter("patron", patron, String.class)
                .getSingleResult()).longValue();
        List<MunicipalityResponse> items = tuples(MUNICIPALITY_FACTS + MUNICIPALITY_FILTER
                + orderBy(order) + "LIMIT :size OFFSET :offset")
                .setParameter("province", provinceCode, String.class).setParameter("patron", patron, String.class)
                .setParameter("size", size).setParameter("offset", (long) page * size)
                .getResultList().stream().map(CatalogRepository::toListing).map(MunicipalityListingView::toResponse)
                .toList();
        return new MunicipalityPage(items, page, size, total);
    }

    /** Término de búsqueda convertido en patrón literal: sus comodines quedan escapados. */
    private static String patron(String search) {
        if (search == null) {
            return null;
        }
        return "%" + search.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
    }

    /** Todos los municipios de una provincia con los hechos de su eliminación, en una sentencia. */
    public List<MunicipalityResponse> municipalitiesOfProvince(String provinceCode) {
        return tuples(MUNICIPALITY_FACTS + "WHERE m.province_code = :province ORDER BY m.code")
                .setParameter("province", provinceCode).getResultList().stream()
                .map(CatalogRepository::toListing).map(MunicipalityListingView::toResponse).toList();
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

    /** Retira la capital de una provincia ya bloqueada por la operación que llama. */
    public void clearCapital(ProvinceCode code) {
        locked(ProvinceEntity.class, code.value()).clearCapital();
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

    private Query<Tuple> tuples(String sql) {
        return em.unwrap(Session.class).createNativeQuery(sql, Tuple.class);
    }

    private static MunicipalityListingView toListing(Tuple row) {
        return new MunicipalityListingView(row.get("code", String.class), row.get("name", String.class),
                row.get("province_code", String.class), ((Number) row.get("hermanos")).longValue(),
                ((Number) row.get("es_capital")).longValue(), row.get("centro_zona", String.class));
    }

    /**
     * La ordenación solo sale de los campos admitidos por {@link MunicipalityOrder},
     * nunca de texto del cliente. El código desempata siempre en sentido
     * ascendente, de modo que el orden es estable entre páginas.
     */
    private static String orderBy(MunicipalityOrder order) {
        String direction = order.direction().name().toUpperCase(Locale.ROOT);
        return switch (order.field()) {
            case code -> "ORDER BY m.code " + direction + " ";
            case name -> "ORDER BY m.name " + direction + ", m.code ASC ";
        };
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
