package es.transporteslevante.modules.logistics.internal.persistence.dao;

import java.util.List;
import java.util.Optional;

import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;

import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.persistence.repository.entity.LogisticZoneEntity;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ZoneView;

/**
 * Acceso a {@code logistic_zones}: sus consultas. Las zonas no se editan desde
 * el catálogo. Devuelve proyecciones o una referencia a una fila sin leerla; el
 * repositorio convierte al dominio las primeras.
 */
@Repository
public class ZoneDao {

    private static final String VIEWS = "es.transporteslevante.modules.logistics.internal.persistence.repository.view.";

    /** Zona logística con el centro resuelto, sin cargar entidades. */
    private static final String HEADER = """
            SELECT NEW %sZoneView(z.id, z.name, k.code, k.name, k.id)
            FROM LogisticZoneEntity z JOIN z.center k
            """.formatted(VIEWS);

    @PersistenceContext
    private EntityManager em;

    public List<ZoneView> list() {
        return em.createQuery(HEADER + "ORDER BY z.id", ZoneView.class).getResultList();
    }

    public Optional<ZoneView> find(long id) {
        return em.createQuery(HEADER + "WHERE z.id = :id", ZoneView.class).setParameter("id", id)
                .setMaxResults(1).getResultList().stream().findFirst();
    }

    /** Referencia a una fila sin consultar la base. */
    public LogisticZoneEntity reference(long id) {
        return em.getReference(LogisticZoneEntity.class, id);
    }
}
