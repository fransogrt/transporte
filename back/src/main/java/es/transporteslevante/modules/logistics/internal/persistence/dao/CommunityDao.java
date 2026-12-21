package es.transporteslevante.modules.logistics.internal.persistence.dao;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import jakarta.persistence.PersistenceContext;

import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.AutonomousCommunityEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.CommunityListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.CommunityView;

/**
 * Acceso a {@code autonomous_communities}: sus consultas, su bloqueo y sus
 * escrituras. Devuelve proyecciones, la entidad de la fila bloqueada o una
 * referencia a una fila sin leerla; el repositorio convierte al dominio las dos
 * primeras. Cada escritura se vuelca antes de devolver para que la base de datos
 * responda dentro de la operación.
 */
@Repository
public class CommunityDao {

    private static final String VIEWS = "es.transporteslevante.modules.logistics.internal.persistence.repository.view.";

    /** Comunidades con el número de sus provincias leído en la misma sentencia. */
    private static final String LISTING = """
            SELECT NEW %sCommunityListingView(c.code, c.name,
                   (SELECT COUNT(p) FROM ProvinceEntity p WHERE p.community.code = c.code))
            FROM AutonomousCommunityEntity c
            """.formatted(VIEWS);

    private static final String HEADER = """
            SELECT NEW %sCommunityView(c.code, c.name)
            FROM AutonomousCommunityEntity c WHERE c.code = :code
            """.formatted(VIEWS);

    @PersistenceContext
    private EntityManager em;

    public List<CommunityListingView> listListing() {
        return em.createQuery(LISTING + "ORDER BY c.code", CommunityListingView.class).getResultList();
    }

    /** Comunidad del listado, con su recuento; vacía si no existe. */
    public Optional<CommunityListingView> findListing(String code) {
        return em.createQuery(LISTING + "WHERE c.code = :code", CommunityListingView.class)
                .setParameter("code", code).setMaxResults(1).getResultList().stream().findFirst();
    }

    public Optional<CommunityView> find(String code) {
        return em.createQuery(HEADER, CommunityView.class).setParameter("code", code)
                .setMaxResults(1).getResultList().stream().findFirst();
    }

    /**
     * Bloquea la fila con {@code SELECT ... FOR UPDATE} sobre una sola tabla;
     * vacía si no existe.
     */
    public Optional<AutonomousCommunityEntity> findForUpdate(String code) {
        return Optional.ofNullable(em.find(AutonomousCommunityEntity.class, code, LockModeType.PESSIMISTIC_WRITE));
    }

    /** Referencia a una fila sin consultar la base. */
    public AutonomousCommunityEntity reference(String code) {
        return em.getReference(AutonomousCommunityEntity.class, code);
    }

    public void insert(AutonomousCommunityEntity entity) {
        em.persist(entity);
        em.flush();
    }

    /** Cambia el nombre de una fila ya bloqueada por la operación que llama. */
    public void rename(String code, String name) {
        locked(code).rename(name);
        em.flush();
    }

    public int delete(String code) {
        return em.createQuery("DELETE FROM AutonomousCommunityEntity c WHERE c.code = :code")
                .setParameter("code", code).executeUpdate();
    }

    /** Fila ya bloqueada por la operación que llama. */
    private AutonomousCommunityEntity locked(String code) {
        return Objects.requireNonNull(em.find(AutonomousCommunityEntity.class, code),
                "La fila debe estar bloqueada por la operación");
    }
}
