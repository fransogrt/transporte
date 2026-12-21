package es.transporteslevante.modules.logistics.internal.persistence.repository.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;

/**
 * Fila de {@code municipalities}. La provincia es una asociación diferida.
 */
@Entity
@Table(name = "municipalities")
public class MunicipalityEntity {

    @Id
    @jakarta.persistence.GeneratedValue(strategy = jakarta.persistence.GenerationType.IDENTITY)
    private Long id;

    @Column(name = "code")
    private String code;

    @Column(name = "name")
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "province_code")
    private ProvinceEntity province;

    protected MunicipalityEntity() {
    }

    public static MunicipalityEntity from(Municipality municipality, ProvinceEntity province) {
        MunicipalityEntity entity = new MunicipalityEntity();
        entity.code = municipality.code().value();
        entity.name = municipality.name();
        entity.province = province;
        return entity;
    }

    public Municipality toDomain() {
        return new Municipality(new MunicipalityCode(code), name,
                new ProvinceRef(new ProvinceCode(province.getCode()), province.getName()), id);
    }

    public Long getId() {
        return id;
    }

    public void update(Municipality municipality, ProvinceEntity province) {
        this.code = municipality.code().value();
        this.name = municipality.name();
        this.province = province;
    }
}
