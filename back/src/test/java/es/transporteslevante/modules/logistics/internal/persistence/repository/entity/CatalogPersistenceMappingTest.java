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
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityView;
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
                "46250", "Valencia", "04013", "Almería");

        Province province = view.toProvince();

        assertEquals(new ProvinceCode("04"), province.code());
        assertEquals("Almería", province.name());
        assertEquals(new AutonomousCommunity(new CommunityCode("01"), "Andalucía"), province.community());
        assertEquals(new LogisticZone(2, "Levante", new MunicipalityRef(new MunicipalityCode("46250"), "Valencia")),
                province.zone());
        assertEquals(new MunicipalityRef(new MunicipalityCode("04013"), "Almería"), province.capital());
    }

    @Test
    void mapsAProvinceHeaderWithoutCapital() {
        ProvinceView view = new ProvinceView("04", "Almería", "01", "Andalucía", 2L, "Levante",
                "46250", "Valencia", null, null);

        assertNull(view.toProvince().capital());
    }

    @Test
    void mapsZonesAndMunicipalities() {
        assertEquals(new LogisticZone(2, "Levante", new MunicipalityRef(new MunicipalityCode("46250"), "Valencia")),
                new ZoneView(2L, "Levante", "46250", "Valencia").toZone());
        assertEquals(new Municipality(new MunicipalityCode("04013"), "Almería", ALMERIA),
                new MunicipalityView("04013", "Almería").toMunicipality(ALMERIA));
    }

    @Test
    void movesProvincesFromTheDomainToTheEntity() {
        Province province = new Province(new ProvinceCode("04"), "Almería",
                new AutonomousCommunity(new CommunityCode("01"), "Andalucía"),
                new LogisticZone(2, "Levante", new MunicipalityRef(new MunicipalityCode("46250"), "Valencia")),
                new MunicipalityRef(new MunicipalityCode("04013"), "Almería"));
        AutonomousCommunityEntity andalucia = AutonomousCommunityEntity.from(province.community());
        LogisticZoneEntity zona = new LogisticZoneEntity();

        ProvinceEntity entity = ProvinceEntity.from(province, andalucia, zona);

        assertEquals("04", entity.getCode());
        assertEquals("Almería", entity.getName());
        assertSame(andalucia, field(entity, "community"));
        assertSame(zona, field(entity, "zone"));
        assertEquals("04013", field(entity, "capitalCode"));

        entity.update(province.changeDetails("Almería nueva", province.community(), province.zone())
                .changeCapital(null), andalucia, zona);

        assertEquals("Almería nueva", entity.getName());
        assertSame(andalucia, field(entity, "community"));
        assertNull(field(entity, "capitalCode"));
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
                        new MunicipalityRef(new MunicipalityCode("46250"), "Valencia")), null),
                communityEntity, new LogisticZoneEntity());
        var municipality = new Municipality(new MunicipalityCode("04013"), "Almería", ALMERIA);
        MunicipalityEntity municipalityEntity = MunicipalityEntity.from(municipality, provinceEntity);

        assertEquals(municipality, municipalityEntity.toDomain());

        municipalityEntity.rename("Almería capital");
        assertEquals("Almería capital", municipalityEntity.toDomain().name());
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
