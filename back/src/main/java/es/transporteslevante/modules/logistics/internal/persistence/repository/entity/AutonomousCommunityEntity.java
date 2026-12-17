package es.transporteslevante.modules.logistics.internal.persistence.repository.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;

/**
 * Fila de {@code autonomous_communities}. Vive en la persistencia: no se expone
 * al dominio ni al controlador.
 */
@Entity
@Table(name = "autonomous_communities")
public class AutonomousCommunityEntity {

    @Id
    @Column(name = "code")
    private String code;

    @Column(name = "name")
    private String name;

    protected AutonomousCommunityEntity() {
    }

    public static AutonomousCommunityEntity from(AutonomousCommunity community) {
        AutonomousCommunityEntity entity = new AutonomousCommunityEntity();
        entity.code = community.code().value();
        entity.name = community.name();
        return entity;
    }

    public AutonomousCommunity toDomain() {
        return new AutonomousCommunity(new CommunityCode(code), name);
    }

    public void rename(String name) {
        this.name = name;
    }
}
