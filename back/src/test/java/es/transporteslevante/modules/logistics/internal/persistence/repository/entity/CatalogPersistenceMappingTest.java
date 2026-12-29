package es.transporteslevante.modules.logistics.internal.persistence.repository.entity;

import java.lang.annotation.Annotation;
import java.lang.reflect.Field;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

import jakarta.persistence.CascadeType;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.ManyToMany;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToMany;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;

import org.junit.jupiter.api.Test;

import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.CommunityListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceListingView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ProvinceView;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.ZoneView;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertTrue;

/**
 * Mapeos entre persistencia y dominio sin Hibernate ni base de datos, y reglas
 * declaradas de las entidades: tablas de Flyway, asociaciones diferidas y sin
 * borrado en cascada.
 */
class CatalogPersistenceMappingTest {

    private static final Map<Class<?>, String> TABLES = Map.of(
            AutonomousCommunityEntity.class, "autonomous_communities",
            ProvinceEntity.class, "provinces",
            MunicipalityEntity.class, "municipalities",
            LogisticZoneEntity.class, "logistic_zones");

    private static final ProvinceRef ALMERIA = new ProvinceRef(new ProvinceCode("04"), "Almería");

    @Test
    void mapsAProvinceHeaderWithItsResolvedReferences() {
        ProvinceView view = new ProvinceView("04", "Almería", "01", "Andalucía", 2L, "Levante",
                "46250", "Valencia", "04013", "Almería", 13L, 250L);

        Province province = view.toProvince();

        assertEquals(new ProvinceCode("04"), province.code());
        assertEquals("Almería", province.name());
        assertEquals(new AutonomousCommunity(new CommunityCode("01"), "Andalucía"), province.community());
        assertEquals(new LogisticZone(2, "Levante", new MunicipalityRef(new MunicipalityCode("46250"), "Valencia", 250L)),
                province.zone());
        assertEquals(new MunicipalityRef(new MunicipalityCode("04013"), "Almería", 13L), province.capital());
    }

    @Test
    void mapsAProvinceHeaderWithoutCapital() {
        ProvinceView view = new ProvinceView("04", "Almería", "01", "Andalucía", 2L, "Levante",
                "46250", "Valencia", null, null, null, 250L);

        assertNull(view.toProvince().capital());
    }

    @Test
    void mapsZonesAndMunicipalities() {
        assertEquals(new LogisticZone(2, "Levante", new MunicipalityRef(new MunicipalityCode("46250"), "Valencia", 250L)),
                new ZoneView(2L, "Levante", "46250", "Valencia", 250L).toZone());
        assertEquals(new Municipality(new MunicipalityCode("04013"), "Almería", ALMERIA, null),
                new MunicipalityView("04013", "Almería", null).toMunicipality(ALMERIA));
    }

    @Test
    void movesProvincesFromTheDomainToTheEntity() {
        Province province = new Province(new ProvinceCode("04"), "Almería",
                new AutonomousCommunity(new CommunityCode("01"), "Andalucía"),
                new LogisticZone(2, "Levante", new MunicipalityRef(new MunicipalityCode("46250"), "Valencia", null)),
                new MunicipalityRef(new MunicipalityCode("04013"), "Almería", 13L));
        AutonomousCommunityEntity andalucia = AutonomousCommunityEntity.from(province.community());
        LogisticZoneEntity zona = new LogisticZoneEntity();

        ProvinceEntity entity = ProvinceEntity.from(province, andalucia, zona);

        assertEquals("04", entity.getCode());
        assertEquals("Almería", entity.getName());
        assertSame(andalucia, field(entity, "community"));
        assertSame(zona, field(entity, "zone"));
        assertEquals(13L, field(entity, "capitalId"));

        entity.update(province.changeDetails("Almería nueva", province.community(), province.zone())
                .changeCapital(null), andalucia, zona);

        assertEquals("Almería nueva", entity.getName());
        assertSame(andalucia, field(entity, "community"));
        assertNull(field(entity, "capitalId"));
    }

    @Test
    void movesCommunitiesAndMunicipalitiesInBothDirections() {
        var community = new AutonomousCommunity(new CommunityCode("01"), "Andalucía");
        AutonomousCommunityEntity communityEntity = AutonomousCommunityEntity.from(community);
        assertEquals(community, communityEntity.toDomain());
        communityEntity.rename("Andalucía oriental");
        assertEquals("Andalucía oriental", communityEntity.toDomain().name());

        ProvinceEntity provinceEntity = ProvinceEntity.from(new Province(new ProvinceCode("04"), "Almería",
                new AutonomousCommunity(new CommunityCode("01"), "Andalucía"), new LogisticZone(2, "Levante",
                        new MunicipalityRef(new MunicipalityCode("46250"), "Valencia", null)), null),
                communityEntity, new LogisticZoneEntity());
        var municipality = new Municipality(new MunicipalityCode("04013"), "Almería", ALMERIA, null);
        MunicipalityEntity municipalityEntity = MunicipalityEntity.from(municipality, provinceEntity);

        assertEquals(municipality, municipalityEntity.toDomain());

        municipalityEntity.update(municipality.update("Almería capital", ALMERIA), provinceEntity);
        assertEquals("Almería capital", municipalityEntity.toDomain().name());
    }

    @Test
    void mapsListingsWithTheirDeletionStatus() {
        assertEquals(new CommunityResponse("01", "Andalucía", 8, false, "tiene 8 provincias"),
                new CommunityListingView("01", "Andalucía", 8).toResponse());
        assertEquals(new CommunityResponse("97", "Sin provincias", 0, true, null),
                new CommunityListingView("97", "Sin provincias", 0).toResponse());
        assertEquals(new ProvinceResponse("04", "Almería", "01", 2L, null, "46250", null, "Levante", 0, true, null, null, null),
                new ProvinceListingView("04", "Almería", "01", 2L, null, "46250", null, "Levante", 0, null, null).toResponse());
        assertEquals(
                new ProvinceResponse("04", "Almería", "01", 2L, "04013", "46250", "Almería", "Levante", 1, false,
                        "tiene 1 municipio", null, null),
                new ProvinceListingView("04", "Almería", "01", 2L, "04013", "46250", "Almería", "Levante", 1, null, null).toResponse());
        assertEquals(new MunicipalityResponse("14021", "Córdoba", "14", false,
                "es la capital y el último municipio de su provincia", true, null, false),
                new MunicipalityListingView("14021", "Córdoba", "14", 1, 1, null, null, false).toResponse());
        assertEquals(new MunicipalityResponse("14021", "Córdoba", "14", true, null, false, null, false),
                new MunicipalityListingView("14021", "Córdoba", "14", 45, 0, null, null, false).toResponse());
        assertEquals(new MunicipalityResponse("14021", "Córdoba", "14", false,
                "es la capital de su provincia y es el centro de la zona logística Andalucía", false, null, false),
                new MunicipalityListingView("14021", "Córdoba", "14", 8, 1, "Andalucía", null, false).toResponse());
    }

    @Test
    void theExceptionalDeletionRetiresTheCapitalOfTheProvinceEntity() {
        Province province = new Province(new ProvinceCode("04"), "Almería",
                new AutonomousCommunity(new CommunityCode("01"), "Andalucía"),
                new LogisticZone(2, "Levante", new MunicipalityRef(new MunicipalityCode("46250"), "Valencia", null)),
                new MunicipalityRef(new MunicipalityCode("04013"), "Almería", 13L));
        ProvinceEntity entity = ProvinceEntity.from(province, new AutonomousCommunityEntity(), new LogisticZoneEntity());
        assertEquals(13L, field(entity, "capitalId"));

        entity.clearCapital();

        assertNull(field(entity, "capitalId"));
    }

    private static Object field(Object entity, String name) {
        try {
            Field field = entity.getClass().getDeclaredField(name);
            field.setAccessible(true);
            return field.get(entity);
        } catch (ReflectiveOperationException exception) {
            throw new IllegalStateException(exception);
        }
    }

    @Test
    void eachEntityMapsToItsFlywayTable() {
        TABLES.forEach((type, table) -> {
            assertEquals(table, type.getAnnotation(Table.class).name(), type.getSimpleName());
            assertTrue(type.isAnnotationPresent(Entity.class), type.getSimpleName());
        });
    }

    @Test
    void associationsAreLazyAndNeverCascadeRemoval() {
        for (Class<?> entity : TABLES.keySet()) {
            for (Field field : entity.getDeclaredFields()) {
                String attribute = entity.getSimpleName() + "." + field.getName();
                ManyToOne association = field.getAnnotation(ManyToOne.class);
                if (association != null) {
                    assertEquals(FetchType.LAZY, association.fetch(), attribute);
                    assertFalse(Arrays.stream(association.cascade())
                            .anyMatch(cascade -> cascade == CascadeType.REMOVE || cascade == CascadeType.ALL), attribute);
                }
                for (Class<? extends Annotation> inverse : List.of(OneToMany.class, OneToOne.class, ManyToMany.class)) {
                    assertNull(field.getAnnotation(inverse), attribute + " no debe tener lado inverso");
                }
            }
        }
    }
}
