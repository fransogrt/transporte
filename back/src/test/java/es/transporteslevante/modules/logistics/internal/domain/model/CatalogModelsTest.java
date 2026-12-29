package es.transporteslevante.modules.logistics.internal.domain.model;

import org.junit.jupiter.api.Test;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;

/**
 * Reglas de los modelos del catálogo y de sus referencias ligeras, sin Spring
 * ni Hibernate. Los detalles por nivel, que son records de datos, los prueba
 * {@code CatalogDetailsTest} en {@code domain/dto/}.
 */
class CatalogModelsTest {

    private static final CommunityCode ANDALUCIA = new CommunityCode("01");
    private static final ProvinceCode ALMERIA = new ProvinceCode("04");
    private static final MunicipalityCode CAPITAL_DE_ALMERIA = new MunicipalityCode("04013");
    private static final MunicipalityCode CAPITAL_DE_MALAGA = new MunicipalityCode("29067");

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
        var municipality = new Municipality(new MunicipalityCode("01059"), "Vitoria",
                new ProvinceRef(new ProvinceCode("01"), "Araba/Álava"), null);

        assertEquals(community.code(), community.rename("Euskadi").code());
        assertEquals(municipality.code(), municipality.update("Vitoria-Gasteiz", municipality.province()).code());
        assertEquals(municipality.province(), municipality.update("Vitoria-Gasteiz", municipality.province()).province());
        assertThrows(InvalidTerritory.class, () -> community.rename(" "));
        assertThrows(InvalidTerritory.class, () -> municipality.update("n".repeat(201), municipality.province()));
    }

    @Test
    void rejectsNonPeninsularModelsAndAMunicipalityFromAnotherProvince() {
        assertThrows(InvalidTerritory.class,
                () -> new AutonomousCommunity(new CommunityCode("04"), "Illes Balears"));
        assertThrows(InvalidTerritory.class,
                () -> Province.create(new ProvinceCode("07"), "Illes Balears", andalucia(), zona()));
        assertThrows(InvalidTerritory.class,
                () -> new Municipality(new MunicipalityCode("01059"), "Vitoria-Gasteiz",
                        new ProvinceRef(new ProvinceCode("03"), "Alicante"), null));
        assertThrows(InvalidTerritory.class,
                () -> new LogisticZone(1, "Centro", new MunicipalityRef(new MunicipalityCode("07040"), "Formentera", null)));
        assertThrows(InvalidTerritory.class, () -> new ProvinceRef(new ProvinceCode("51"), "Ceuta"));
        assertThrows(InvalidTerritory.class, () -> new MunicipalityRef(new MunicipalityCode("51001"), "Ceuta", null));
    }

    @Test
    void requiresAZoneAndAcceptsOnlyAnOptionalCapitalFromTheSameProvince() {
        Province province = almeria();

        assertNull(province.capital());
        Province withCapital = province.changeCapital(new MunicipalityRef(CAPITAL_DE_ALMERIA, "Almería", null));
        assertEquals(withCapital.capital(), withCapital.changeDetails("Almería", andalucia(), zona()).capital());
        assertNull(withCapital.changeCapital(null).capital());
        assertThrows(InvalidTerritory.class,
                () -> province.changeCapital(new MunicipalityRef(CAPITAL_DE_MALAGA, "Málaga", null)));
        assertThrows(InvalidTerritory.class, () -> new LogisticZone(0, "Sin zona",
                new MunicipalityRef(CAPITAL_DE_ALMERIA, "Almería", null)));
    }

    @Test
    void referencesCarryIdentityAndNameAndRejectInvalidOnes() {
        assertEquals("Almería", new ProvinceRef(ALMERIA, "  Almería  ").name());
        assertEquals("Córdoba", new MunicipalityRef(new MunicipalityCode("14021"), "  Córdoba ", null).name());
        assertThrows(InvalidTerritory.class, () -> new ProvinceRef(ALMERIA, " "));
        assertThrows(InvalidTerritory.class, () -> new MunicipalityRef(CAPITAL_DE_ALMERIA, "x".repeat(201), null));
        assertThrows(InvalidTerritory.class, () -> new MunicipalityRef(CAPITAL_DE_ALMERIA, null, null));
        assertThrows(NullPointerException.class, () -> new ProvinceRef(null, "Almería"));
        assertThrows(NullPointerException.class, () -> new MunicipalityRef(null, "Almería", null));
    }

    @Test
    void aProvinceNeedsItsCommunityAndItsZone() {
        assertThrows(NullPointerException.class, () -> Province.create(ALMERIA, "Almería", null, zona()));
        assertThrows(NullPointerException.class, () -> Province.create(ALMERIA, "Almería", andalucia(), null));
        assertThrows(NullPointerException.class, () -> new LogisticZone(1, "Andalucía", null));
    }

    @Test
    void aTerritoryWithoutChildrenCanBeDeletedAndWithThemReportsTheirNumber() {
        assertEquals(new DeletionStatus(true, null, false), DeletionStatus.withoutChildren(0, "provincia", "provincias"));
        assertEquals(new DeletionStatus(false, "tiene 1 provincia", false),
                DeletionStatus.withoutChildren(1, "provincia", "provincias"));
        assertEquals(new DeletionStatus(false, "tiene 45 municipios", false),
                DeletionStatus.withoutChildren(45, "municipio", "municipios"));
    }

    @Test
    void aMunicipalityIsDeletedUnlessItIsACapitalOrAZoneCenter() {
        assertEquals(new DeletionStatus(true, null, false), DeletionStatus.ofMunicipality(false, true, null));
        assertEquals(new DeletionStatus(false, "es la capital de su provincia", false),
                DeletionStatus.ofMunicipality(true, false, null));
        assertEquals(new DeletionStatus(false, "es el centro de la zona logística Norte", false),
                DeletionStatus.ofMunicipality(false, true, "Norte"));
        assertEquals(new DeletionStatus(false, "es la capital y el último municipio de su provincia", true),
                DeletionStatus.ofMunicipality(true, true, null));
        // La última capital que además es centro de zona no admite la baja excepcional.
        assertEquals(new DeletionStatus(false,
                "es la capital y el último municipio de su provincia y es el centro de la zona logística Norte", false),
                DeletionStatus.ofMunicipality(true, true, "Norte"));
    }

    @Test
    void municipalityOrderAdmitsOnlyItsFieldsAndDirections() {
        assertEquals(MunicipalityOrder.BY_CODE, MunicipalityOrder.of(null, null));
        assertEquals(new MunicipalityOrder(MunicipalityOrder.Field.name, MunicipalityOrder.Direction.desc),
                MunicipalityOrder.of("name", "desc"));
        InvalidTerritory field = assertThrows(InvalidTerritory.class, () -> MunicipalityOrder.of("id; DROP TABLE municipalities", "asc"));
        assertEquals("La ordenación admite los campos code y name.", field.getMessage());
        InvalidTerritory direction = assertThrows(InvalidTerritory.class, () -> MunicipalityOrder.of("code", " sideways"));
        assertEquals("El sentido de la ordenación es asc o desc.", direction.getMessage());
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
}
