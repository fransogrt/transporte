package es.transporteslevante.modules.logistics.internal.domain.model;

import org.junit.jupiter.api.Test;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

class CatalogModelsTest {

    @Test
    void keepsLeadingZerosAndRejectsAnInvalidIneCode() {
        assertEquals("01", new ProvinceCode("01").value());
        assertEquals("01059", new MunicipalityCode("01059").value());
        assertThrows(InvalidTerritory.class, () -> new ProvinceCode("1"));
        assertThrows(InvalidTerritory.class, () -> new MunicipalityCode("0105x"));
    }

    @Test
    void keepsIdentityAndProvinceWhenRenaming() {
        var community = new AutonomousCommunity(new CommunityCode("16"), "País Vasco");
        var municipality = new Municipality(new MunicipalityCode("01059"), "Vitoria", new ProvinceCode("01"));

        assertEquals(community.code(), community.rename("Euskadi").code());
        assertEquals(municipality.code(), municipality.rename("Vitoria-Gasteiz").code());
        assertEquals(municipality.provinceCode(), municipality.rename("Vitoria-Gasteiz").provinceCode());
        assertThrows(InvalidTerritory.class, () -> community.rename(" "));
        assertThrows(InvalidTerritory.class, () -> municipality.rename("n".repeat(201)));
    }

    @Test
    void rejectsNonPeninsularModelsAndAMunicipalityFromAnotherProvince() {
        assertThrows(InvalidTerritory.class,
                () -> new AutonomousCommunity(new CommunityCode("04"), "Illes Balears"));
        assertThrows(InvalidTerritory.class,
                () -> Province.create(new ProvinceCode("07"), "Illes Balears", new CommunityCode("16"), 1));
        assertThrows(InvalidTerritory.class,
                () -> new Municipality(new MunicipalityCode("01059"), "Vitoria-Gasteiz", new ProvinceCode("03")));
        assertThrows(InvalidTerritory.class,
                () -> new LogisticZone(1, "Centro", new MunicipalityCode("07040")));
    }

    @Test
    void requiresAZoneAndAcceptsOnlyAnOptionalCapitalFromTheSameProvince() {
        ProvinceCode code = new ProvinceCode("01");
        CommunityCode community = new CommunityCode("16");
        MunicipalityCode capital = new MunicipalityCode("01059");
        Province province = Province.create(code, "Araba/Álava", community, 3);

        assertNull(province.capitalCode());
        Province withCapital = province.changeCapital(capital);
        assertEquals(capital, withCapital.changeDetails("Álava", community, 3).capitalCode());
        assertNull(withCapital.changeCapital(null).capitalCode());
        assertThrows(InvalidTerritory.class, () -> province.changeCapital(new MunicipalityCode("03014")));
        assertThrows(InvalidTerritory.class, () -> Province.create(code, "Álava", community, 0));
    }
}
