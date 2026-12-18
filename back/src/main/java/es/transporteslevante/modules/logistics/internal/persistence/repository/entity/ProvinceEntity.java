package es.transporteslevante.modules.logistics.internal.persistence.repository.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

import es.transporteslevante.modules.logistics.internal.domain.model.Province;

/**
 * Fila de {@code provinces}. Las asociaciones son diferidas y no borran en
 * cascada. La capital se escribe en {@code capitalCode} y su asociación es de
 * solo lectura.
 */
@Entity
@Table(name = "provinces")
public class ProvinceEntity {

    @Id
    @Column(name = "code")
    private String code;

    @Column(name = "name")
    private String name;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "community_code")
    private AutonomousCommunityEntity community;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "zone_id")
    private LogisticZoneEntity zone;

    @Column(name = "capital_code")
    private String capitalCode;

    /**
     * Asociación de solo lectura por {@code capital_code}. La clave ajena de la
     * base es compuesta, {@code (capital_code, code) -> municipalities(code, province_code)},
     * y es la que exige que la capital sea de la propia provincia. Se mapea solo por
     * la primera columna porque una asociación que referencia una columna que no es
     * la clave primaria de {@code MunicipalityEntity} no puede ser diferida: leería
     * la capital al cargar cada provincia.
     */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "capital_code", referencedColumnName = "code", insertable = false, updatable = false)
    private MunicipalityEntity capital;

    protected ProvinceEntity() {
    }

    public static ProvinceEntity from(Province province, AutonomousCommunityEntity community, LogisticZoneEntity zone) {
        ProvinceEntity entity = new ProvinceEntity();
        entity.code = province.code().value();
        entity.update(province, community, zone);
        return entity;
    }

    public String getCode() {
        return code;
    }

    public String getName() {
        return name;
    }

    public void update(Province province, AutonomousCommunityEntity community, LogisticZoneEntity zone) {
        this.name = province.name();
        this.community = community;
        this.zone = zone;
        this.capitalCode = province.capital() == null ? null : province.capital().code().value();
    }

    /** Retira la capital asignada; solo la baja excepcional de la última capital lo hace. */
    public void clearCapital() {
        this.capitalCode = null;
    }
}
