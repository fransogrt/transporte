package es.transporteslevante.modules.logistics.internal.persistence.repository.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

/**
 * Fila de {@code logistic_zones}. El centro logístico es una asociación diferida.
 */
@Entity
@Table(name = "logistic_zones")
public class LogisticZoneEntity {

    @Id
    @Column(name = "id")
    private Long id;

    @Column(name = "name")
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "center_code")
    private MunicipalityEntity center;

    protected LogisticZoneEntity() {
    }
}
