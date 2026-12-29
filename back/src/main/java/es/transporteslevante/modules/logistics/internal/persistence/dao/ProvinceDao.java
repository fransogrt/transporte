package es.transporteslevante.modules.logistics.internal.persistence.dao;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;

import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.AutonomousCommunityEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.LogisticZoneEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.ProvinceEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceRefView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceView;

/**
 * Acceso a {@code provinces}: sus consultas, su bloqueo y sus escrituras.
 * Devuelve proyecciones, la entidad de la fila bloqueada o una referencia a una
 * fila sin leerla; el repositorio convierte al dominio las dos primeras. Cada
 * escritura se vuelca antes de devolver para que la base de datos responda
 * dentro de la operación.
 */
@Repository
public class ProvinceDao {

    private static final String VIEWS = "es.transporteslevante.modules.logistics.internal.persistence.repository.view.";

    /** Provincias con capital y zona resueltas y el número de sus municipios, sin cargar entidades. */
    private static final String LISTING = """
            SELECT NEW %sProvinceListingView(p.code, p.name, p.community.code, p.zone.id, m.code,
                   p.zone.center.code, m.name, z.name,
                   (SELECT COUNT(x) FROM MunicipalityEntity x WHERE x.province.code = p.code), m.id, z.center.id)
            FROM ProvinceEntity p JOIN p.zone z LEFT JOIN p.capital m
            """.formatted(VIEWS);

    /** Cabecera de provincia con los nombres de sus referencias, sin cargar entidades. */
    private static final String HEADER = """
            SELECT NEW %sProvinceView(p.code, p.name, c.code, c.name, z.id, z.name, k.code, k.name,
                   m.code, m.name, m.id, k.id)
            FROM ProvinceEntity p JOIN p.community c JOIN p.zone z JOIN z.center k LEFT JOIN p.capital m
            """.formatted(VIEWS);

    private static final String REFERENCE = """
            SELECT NEW %sProvinceRefView(p.code, p.name)
            FROM ProvinceEntity p WHERE p.code = :code
            """.formatted(VIEWS);

    @PersistenceContext
    private EntityManager em;

    /** Provincias del listado; solo las de la comunidad indicada, o todas si es {@code null}. */
    public List<ProvinceListingView> listListing(String communityCode) {
        var query = em.createQuery(LISTING
                + (communityCode == null ? "" : "WHERE p.community.code = :community ") + "ORDER BY p.code",
                ProvinceListingView.class);
        return communityCode == null ? query.getResultList()
                : query.setParameter("community", communityCode).getResultList();
    }

    /** Provincia del listado, con su recuento; vacía si no existe. */
    public Optional<ProvinceListingView> findListing(String code) {
        return em.createQuery(LISTING + "WHERE p.code = :code", ProvinceListingView.class)
                .setParameter("code", code).setMaxResults(1).getResultList().stream().findFirst();
    }

    public Optional<ProvinceView> find(String code) {
        return em.createQuery(HEADER + "WHERE p.code = :code", ProvinceView.class)
                .setParameter("code", code).setMaxResults(1).getResultList().stream().findFirst();
    }

    /** Cabeceras de las provincias de una comunidad, con sus referencias resueltas. */
    public List<ProvinceView> listHeadersOfCommunity(String communityCode) {
        return em.createQuery(HEADER + "WHERE c.code = :community ORDER BY p.code", ProvinceView.class)
                .setParameter("community", communityCode).getResultList();
    }

    /** Identidad y nombre de una provincia; vacía si no existe. */
    public Optional<ProvinceRefView> findReference(String code) {
        return em.createQuery(REFERENCE, ProvinceRefView.class).setParameter("code", code)
                .setMaxResults(1).getResultList().stream().findFirst();
    }

    /**
     * Bloquea la fila con {@code SELECT ... FOR UPDATE} sobre una sola tabla;
     * vacía si no existe.
     */
    public Optional<ProvinceEntity> findForUpdate(String code) {
        return Optional.ofNullable(em.find(ProvinceEntity.class, code, LockModeType.PESSIMISTIC_WRITE));
    }

    /** Referencia a una fila sin consultar la base. */
    public ProvinceEntity reference(String code) {
        return em.getReference(ProvinceEntity.class, code);
    }

    public void insert(ProvinceEntity entity) {
        em.persist(entity);
        em.flush();
    }

    /**
     * Cambia el nombre, la comunidad, la zona y la capital de una fila ya
     * bloqueada por la operación que llama.
     */
    public void update(String code, Province province, AutonomousCommunityEntity community,
                       LogisticZoneEntity zone) {
        locked(code).update(province, community, zone);
        em.flush();
    }

    /** Retira la capital de una provincia ya bloqueada por la operación que llama. */
    public void clearCapital(String code) {
        locked(code).clearCapital();
        em.flush();
    }

    public int delete(String code) {
        return em.createQuery("DELETE FROM ProvinceEntity p WHERE p.code = :code").setParameter("code", code)
                .executeUpdate();
    }

    /** Fila ya bloqueada por la operación que llama. */
    private ProvinceEntity locked(String code) {
        return Objects.requireNonNull(em.find(ProvinceEntity.class, code),
                "La fila debe estar bloqueada por la operación");
    }
}
