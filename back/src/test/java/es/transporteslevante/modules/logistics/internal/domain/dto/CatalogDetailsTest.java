package es.transporteslevante.modules.logistics.internal.domain.dto;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.Test;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Reglas de los detalles por nivel, los records de datos con los que el
 * servicio abre un territorio, con y sin hijos, sin Spring ni Hibernate.
 */
class CatalogDetailsTest {

    private static final CommunityCode ANDALUCIA = new CommunityCode("01");
    private static final ProvinceCode ALMERIA = new ProvinceCode("04");
    private static final MunicipalityCode CAPITAL_DE_ALMERIA = new MunicipalityCode("04013");

    @Test
    void detailsAdmitAnEmptyLevelThatIsNeverNull() {
        CommunityDetail emptyCommunity = new CommunityDetail(andalucia(), List.of());
        ProvinceDetail emptyProvince = new ProvinceDetail(almeria(), List.of());

        assertTrue(emptyCommunity.provinces().isEmpty());
        assertTrue(emptyProvince.municipalities().isEmpty());
        assertThrows(NullPointerException.class, () -> new CommunityDetail(null, List.of()));
        assertThrows(NullPointerException.class, () -> new CommunityDetail(andalucia(), null));
        assertThrows(NullPointerException.class,
                () -> new ProvinceDetail(almeria(), Arrays.asList((Municipality) null)));
    }

    @Test
    void detailsGatherOnlyTheirOwnChildrenAndDoNotChange() {
        Province province = almeria().changeCapital(new MunicipalityRef(CAPITAL_DE_ALMERIA, "Almería", null));
        CommunityDetail community = new CommunityDetail(andalucia(), List.of(province));
        ProvinceDetail detail = new ProvinceDetail(province,
                List.of(municipality("04013", "Almería"), municipality("04020", "Adra")));

        assertEquals(andalucia(), community.community());
        assertEquals(List.of(province), community.provinces());
        assertEquals(province, detail.province());
        assertEquals(List.of("04013", "04020"), detail.municipalities().stream().map(m -> m.code().value()).toList());
        assertThrows(UnsupportedOperationException.class, () -> community.provinces().add(province));
        assertThrows(UnsupportedOperationException.class, () -> detail.municipalities().clear());
    }

    @Test
    void detailsRejectChildrenFromAnotherTerritory() {
        var paisVasco = new AutonomousCommunity(new CommunityCode("16"), "País Vasco");
        var alegría = new Municipality(new MunicipalityCode("01001"), "Alegría-Dulantzi",
                new ProvinceRef(new ProvinceCode("01"), "Araba/Álava"), null);

        assertThrows(InvalidTerritory.class, () -> new CommunityDetail(paisVasco, List.of(almeria())));
        assertThrows(InvalidTerritory.class, () -> new ProvinceDetail(almeria(), List.of(alegría)));
    }

    private static AutonomousCommunity andalucia() {
        return new AutonomousCommunity(ANDALUCIA, "Andalucía");
    }

    private static LogisticZone zona() {
        return new LogisticZone(1, "Andalucía", new MunicipalityRef(new MunicipalityCode("14021"), "Córdoba", null));
    }

    private static Province almeria() {
        return Province.create(ALMERIA, "Almería", andalucia(), zona());
    }

    private static Municipality municipality(String code, String name) {
        return new Municipality(new MunicipalityCode(code), name, new ProvinceRef(ALMERIA, "Almería"), null);
    }
}
