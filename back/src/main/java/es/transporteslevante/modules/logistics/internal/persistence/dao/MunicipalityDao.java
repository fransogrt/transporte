package es.transporteslevante.modules.logistics.internal.persistence.dao;

import java.util.List;
import java.util.Locale;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;
import jakarta.persistence.Tuple;

import org.hibernate.Session;
import org.hibernate.query.Query;
import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.ProvinceEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.MunicipalityEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityView;

/**
 * Acceso a {@code municipalities}: sus consultas, su bloqueo y sus escrituras.
 * Devuelve proyecciones o la entidad de la fila bloqueada; el repositorio las
 * convierte al dominio. Cada escritura se vuelca antes de devolver para que la
 * base de datos responda dentro de la operación.
 */
@Repository
public class MunicipalityDao {

    private static final String VIEWS = "es.transporteslevante.modules.logistics.internal.persistence.repository.view.";

    /** Municipios de una provincia con su identidad y su nombre, sin cargar entidades. */
    private static final String OF_PROVINCE = """
            SELECT NEW %sMunicipalityView(m.code, m.name, m.id)
            FROM MunicipalityEntity m WHERE m.province.code = :province ORDER BY m.code, m.id
            """.formatted(VIEWS);

    private static final String REFERENCE = """
            SELECT NEW %sMunicipalityView(m.code, m.name, m.id)
            FROM MunicipalityEntity m WHERE m.code = :code
            """.formatted(VIEWS);

    /**
     * Municipios con los hechos que deciden su eliminación, leídos en la misma
     * sentencia. Los agregados son subconsultas correlacionadas de la propia fila:
     * ninguna fila dispara una consulta aparte.
     */
    private static final String FACTS = """
            SELECT m.id AS id, m.code AS code, m.name AS name, m.province_code AS province_code,
                   (SELECT COUNT(*) FROM municipalities d
                    WHERE d.code = m.code AND d.name = m.name AND d.id <> m.id) AS homonimos,
                   (SELECT COUNT(*) FROM municipalities h WHERE h.province_code = m.province_code) AS hermanos,
                   (SELECT COUNT(*) FROM provinces p WHERE p.capital_id = m.id) AS es_capital,
                   (SELECT z.name FROM logistic_zones z WHERE z.center_id = m.id) AS centro_zona
            FROM municipalities m
            """;

    /**
     * El código se guarda en ascii y la búsqueda llega en Unicode: la columna se
     * convierte para compararlas. LIKE sigue el cotejamiento de la columna, que
     * ignora mayúsculas y tildes; los comodines del término se escapan con
     * {@code !} para que la búsqueda no los admita. No tiene equivalente en JPQL,
     * así que el listado de municipios es una consulta nativa.
     */
    private static final String FILTER = """
            WHERE (:province IS NULL OR m.province_code = :province)
                AND (:patron IS NULL OR m.name LIKE :patron ESCAPE '!'
                    OR CONVERT(m.code USING utf8mb4) LIKE :patron ESCAPE '!')
            """;

    @PersistenceContext
    private EntityManager em;

    /** Identidad y nombre de un municipio; vacío si no existe. */
    public Optional<MunicipalityView> findByCode(String code, Long id) {
        var query = em.createQuery(REFERENCE + byId(id), MunicipalityView.class).setParameter("code", code);
        if (id != null) query.setParameter("id", id);
        return unique(query.setMaxResults(2).getResultList());
    }

    public List<MunicipalityView> listOfProvince(String provinceCode) {
        return em.createQuery(OF_PROVINCE, MunicipalityView.class).setParameter("province", provinceCode)
                .getResultList();
    }

    /** Municipio con los hechos de su eliminación; vacío si no existe. */
    public Optional<MunicipalityListingView> findListing(String code, Long id) {
        var query = listing(FACTS + "WHERE m.code = :code" + byId(id)).setParameter("code", code);
        if (id != null) query.setParameter("id", id);
        return unique(query.setMaxResults(2).getResultList()).map(MunicipalityDao::toListing);
    }

    private static String byId(Long id) {
        return id == null ? "" : " AND m.id = :id";
    }

    private static <T> Optional<T> unique(List<T> rows) {
        if (rows.size() > 1) {
            throw CatalogException.conflict("Hay varios municipios con ese código INE. Indica el identificador del municipio.");
        }
        return rows.stream().findFirst();
    }

    /** Número de municipios que cumplen el filtro de una página: una sentencia. */
    public long count(String provinceCode, String search) {
        String patron = patron(search);
        return ((Number) em.unwrap(Session.class).createNativeQuery("SELECT COUNT(*) FROM municipalities m " + FILTER)
                .setParameter("province", provinceCode, String.class).setParameter("patron", patron, String.class)
                .getSingleResult()).longValue();
    }

    /** Filas de una página con los hechos de su eliminación: una sentencia. */
    public List<MunicipalityListingView> page(String provinceCode, String search, int page, int size,
                                              MunicipalityOrder order) {
        String patron = patron(search);
        return listing(FACTS + FILTER + orderBy(order) + "LIMIT :size OFFSET :offset")
                .setParameter("province", provinceCode, String.class).setParameter("patron", patron, String.class)
                .setParameter("size", size).setParameter("offset", (long) page * size)
                .getResultList().stream().map(MunicipalityDao::toListing).toList();
    }

    /** Todos los municipios de una provincia con los hechos de su eliminación, en una sentencia. */
    public List<MunicipalityListingView> listListingOfProvince(String provinceCode) {
        return listing(FACTS + "WHERE m.province_code = :province ORDER BY m.code, m.id")
                .setParameter("province", provinceCode).getResultList().stream()
                .map(MunicipalityDao::toListing).toList();
    }

    /**
     * Bloquea la fila con {@code SELECT ... FOR UPDATE} sobre una sola tabla;
     * vacía si no existe.
     */
    public Optional<MunicipalityEntity> findForUpdate(String code, Long id) {
        var query = em.createQuery("FROM MunicipalityEntity m WHERE m.code = :code" + byId(id),
                MunicipalityEntity.class).setParameter("code", code).setLockMode(LockModeType.PESSIMISTIC_WRITE);
        if (id != null) query.setParameter("id", id);
        return unique(query.setMaxResults(2).getResultList());
    }

    public void insert(MunicipalityEntity entity, String code) {
        // Lectura actual bajo bloqueo, incluso si ya se abrió una instantánea de lectura.
        if (findForUpdate(code, null).isPresent()) {
            throw CatalogException.conflict("El código indicado ya existe.");
        }
        em.persist(entity);
        em.flush();
    }

    public void update(Municipality municipality, ProvinceEntity province) {
        em.find(MunicipalityEntity.class, municipality.id()).update(municipality, province);
        em.flush();
    }

    public int delete(String code, Long id) {
        if (id == null) {
            var row = findForUpdate(code, null);
            if (row.isEmpty()) return 0;
            id = row.get().getId();
        }
        return em.createQuery("DELETE FROM MunicipalityEntity m WHERE m.code = :code AND m.id = :id")
                .setParameter("code", code).setParameter("id", id)
                .executeUpdate();
    }

    /** Sentencia nativa cuyas columnas se leen por nombre. */
    private Query<Tuple> listing(String sql) {
        return em.unwrap(Session.class).createNativeQuery(sql, Tuple.class);
    }

    private static MunicipalityListingView toListing(Tuple row) {
        return new MunicipalityListingView(row.get("code", String.class), row.get("name", String.class),
                row.get("province_code", String.class), ((Number) row.get("hermanos")).longValue(),
                ((Number) row.get("es_capital")).longValue(), row.get("centro_zona", String.class),
                ((Number) row.get("id")).longValue(), ((Number) row.get("homonimos")).longValue() > 0);
    }

    /** Término de búsqueda convertido en patrón literal: sus comodines quedan escapados. */
    private static String patron(String search) {
        if (search == null) {
            return null;
        }
        return "%" + search.replace("!", "!!").replace("%", "!%").replace("_", "!_") + "%";
    }

    /**
     * La ordenación solo sale de los campos admitidos por {@link MunicipalityOrder},
     * nunca de texto del cliente. El identificador desempata los INE iguales.
     */
    private static String orderBy(MunicipalityOrder order) {
        String direction = order.direction().name().toUpperCase(Locale.ROOT);
        return switch (order.field()) {
            case code -> "ORDER BY m.code " + direction + ", m.id ASC ";
            case name -> "ORDER BY m.name " + direction + ", m.code ASC, m.id ASC ";
        };
    }
}
