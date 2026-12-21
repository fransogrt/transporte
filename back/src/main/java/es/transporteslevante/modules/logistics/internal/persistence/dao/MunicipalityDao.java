package es.transporteslevante.modules.logistics.internal.persistence.dao;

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

import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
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
            SELECT NEW %sMunicipalityView(m.code, m.name)
            FROM MunicipalityEntity m WHERE m.province.code = :province ORDER BY m.code
            """.formatted(VIEWS);

    private static final String REFERENCE = """
            SELECT NEW %sMunicipalityView(m.code, m.name)
            FROM MunicipalityEntity m WHERE m.code = :code
            """.formatted(VIEWS);

    /**
     * Municipios con los hechos que deciden su eliminación, leídos en la misma
     * sentencia. Los agregados son subconsultas correlacionadas de la propia fila:
     * ninguna fila dispara una consulta aparte.
     */
    private static final String FACTS = """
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
    private static final String FILTER = """
            WHERE (:province IS NULL OR m.province_code = :province)
                AND (:patron IS NULL OR m.name LIKE :patron ESCAPE '!'
                    OR CONVERT(m.code USING utf8mb4) LIKE :patron ESCAPE '!')
            """;

    @PersistenceContext
    private EntityManager em;

    /** Identidad y nombre de un municipio; vacío si no existe. */
    public Optional<MunicipalityView> findByCode(String code) {
        return em.createQuery(REFERENCE, MunicipalityView.class).setParameter("code", code)
                .setMaxResults(1).getResultList().stream().findFirst();
    }

    public List<MunicipalityView> listOfProvince(String provinceCode) {
        return em.createQuery(OF_PROVINCE, MunicipalityView.class).setParameter("province", provinceCode)
                .getResultList();
    }

    /** Municipio con los hechos de su eliminación; vacío si no existe. */
    public Optional<MunicipalityListingView> findListing(String code) {
        return listing(FACTS + "WHERE m.code = :code").setParameter("code", code).setMaxResults(1).getResultList()
                .stream().map(MunicipalityDao::toListing).findFirst();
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
        return listing(FACTS + "WHERE m.province_code = :province ORDER BY m.code")
                .setParameter("province", provinceCode).getResultList().stream()
                .map(MunicipalityDao::toListing).toList();
    }

    /**
     * Bloquea la fila con {@code SELECT ... FOR UPDATE} sobre una sola tabla;
     * vacía si no existe.
     */
    public Optional<MunicipalityEntity> findForUpdate(String code) {
        return Optional.ofNullable(em.find(MunicipalityEntity.class, code, LockModeType.PESSIMISTIC_WRITE));
    }

    public void insert(MunicipalityEntity entity) {
        em.persist(entity);
        em.flush();
    }

    /** Cambia el nombre de una fila ya bloqueada por la operación que llama. */
    public void rename(String code, String name) {
        locked(code).rename(name);
        em.flush();
    }

    public int delete(String code) {
        return em.createQuery("DELETE FROM MunicipalityEntity m WHERE m.code = :code").setParameter("code", code)
                .executeUpdate();
    }

    /** Sentencia nativa cuyas columnas se leen por nombre. */
    private Query<Tuple> listing(String sql) {
        return em.unwrap(Session.class).createNativeQuery(sql, Tuple.class);
    }

    private static MunicipalityListingView toListing(Tuple row) {
        return new MunicipalityListingView(row.get("code", String.class), row.get("name", String.class),
                row.get("province_code", String.class), ((Number) row.get("hermanos")).longValue(),
                ((Number) row.get("es_capital")).longValue(), row.get("centro_zona", String.class));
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

    /** Fila ya bloqueada por la operación que llama. */
    private MunicipalityEntity locked(String code) {
        return Objects.requireNonNull(em.find(MunicipalityEntity.class, code),
                "La fila debe estar bloqueada por la operación");
    }
}
