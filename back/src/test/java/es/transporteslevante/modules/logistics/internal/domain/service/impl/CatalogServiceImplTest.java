package es.transporteslevante.modules.logistics.internal.domain.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.List;
import java.util.Optional;
import java.util.Set;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.detail.CommunityDetail;
import es.transporteslevante.modules.logistics.internal.domain.model.detail.ProvinceDetail;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.persistence.repository.CatalogRepository;

/**
 * Lógica de {@link CatalogServiceImpl} aislada de Spring y de MariaDB: el
 * repositorio es un doble. Solo comprueba qué transacciones declaran las
 * operaciones, no su efecto en ejecución, ni el proxy ni el contrato HTTP, que
 * cubre la prueba de integración.
 */
@ExtendWith(MockitoExtension.class)
class CatalogServiceImplTest {

    private static final ProvinceCode PROVINCIA = new ProvinceCode("98");
    private static final CommunityCode COMUNIDAD = new CommunityCode("01");
    private static final MunicipalityCode CAPITAL = new MunicipalityCode("98001");

    private static final AutonomousCommunity ANDALUCIA = new AutonomousCommunity(COMUNIDAD, "Andalucía");
    private static final AutonomousCommunity PAIS_VASCO = new AutonomousCommunity(new CommunityCode("16"), "País Vasco");
    private static final LogisticZone ZONA_1 = zona(1, "Andalucía", "14021");
    private static final LogisticZone ZONA_2 = zona(2, "Levante", "46250");
    private static final MunicipalityRef CAPITAL_REF = new MunicipalityRef(CAPITAL, "Capital");
    private static final ProvinceRef PROVINCIA_REF = new ProvinceRef(PROVINCIA, "Provincia de prueba");

    private static final Province ACTUAL = new Province(PROVINCIA, "Provincia de prueba", ANDALUCIA, ZONA_1, CAPITAL_REF);
    private static final Province SIN_CAPITAL = new Province(PROVINCIA, "Provincia de prueba", ANDALUCIA, ZONA_1, null);

    /** Consultas: heredan de la clase la transacción de solo lectura. */
    private static final Set<String> READS = Set.of("communities", "community", "communityDetail", "provinces",
            "province", "municipalities", "provinceDetail", "provinceMunicipalities", "municipality", "zones");

    /** Cambios: cada uno declara su propia transacción de lectura y escritura. */
    private static final Set<String> CHANGES = Set.of("createCommunity", "renameCommunity", "deleteCommunity",
            "createProvince", "updateProvince", "deleteProvince", "createMunicipality", "renameMunicipality",
            "deleteMunicipality");

    @Mock
    private CatalogRepository catalog;

    private CatalogServiceImpl service;

    @BeforeEach
    void setUp() {
        service = new CatalogServiceImpl(catalog);
    }

    @Test
    void keepsEveryFieldOfTheProvinceWhenThePatchSendsNone() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));

        ProvinceResponse result = service.updateProvince("98", null, null, null, false, null);

        assertThat(result).isEqualTo(new ProvinceResponse("98", "Provincia de prueba", "01", 1, "98001", "14021"));
        verify(catalog).updateProvince(ACTUAL);
    }

    @Test
    void changesOnlyTheFieldsThePatchSends() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.zone(2L)).thenReturn(Optional.of(ZONA_2));

        service.updateProvince("98", "Provincia editada", null, 2L, false, null);

        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia editada", ANDALUCIA, ZONA_2, CAPITAL_REF));
    }

    @Test
    void changesTheCommunityThePatchSends() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.community(new CommunityCode("16"))).thenReturn(Optional.of(PAIS_VASCO));

        service.updateProvince("98", null, "16", null, false, null);

        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia de prueba", PAIS_VASCO, ZONA_1, CAPITAL_REF));
    }

    @Test
    void clearsTheCapitalOnlyWhenThePatchSendsItAsNull() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));

        ProvinceResponse result = service.updateProvince("98", null, null, null, true, null);

        assertThat(result).isEqualTo(new ProvinceResponse("98", "Provincia de prueba", "01", 1, null, "14021"));
        verify(catalog).updateProvince(SIN_CAPITAL);
    }

    @Test
    void setsTheCapitalThePatchSends() {
        MunicipalityRef nueva = new MunicipalityRef(new MunicipalityCode("98002"), "Nueva");
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));
        when(catalog.municipalityRef(new MunicipalityCode("98002"))).thenReturn(Optional.of(nueva));

        ProvinceResponse result = service.updateProvince("98", null, null, null, true, "98002");

        assertThat(result).isEqualTo(new ProvinceResponse("98", "Provincia de prueba", "01", 1, "98002", "14021"));
        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia de prueba", ANDALUCIA, ZONA_1, nueva));
    }

    @Test
    void reportsAMissingProvinceInsteadOfUpdatingIt() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.empty());

        assertMissing(() -> service.updateProvince("98", "Provincia editada", null, null, false, null));

        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void rejectsACapitalOfAnotherProvinceWithoutLookingItUp() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));

        assertInvalidTerritory(() -> service.updateProvince("98", null, null, null, true, "03014"),
                "La capital debe ser un municipio de la propia provincia.");

        verify(catalog, never()).municipalityRef(any());
        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void createsAProvinceWithoutCapital() {
        when(catalog.community(COMUNIDAD)).thenReturn(Optional.of(ANDALUCIA));
        when(catalog.zone(1L)).thenReturn(Optional.of(ZONA_1));

        ProvinceResponse result = service.createProvince("98", "Provincia de prueba", "01", 1);

        assertThat(result).isEqualTo(new ProvinceResponse("98", "Provincia de prueba", "01", 1, null, "14021"));
        verify(catalog).insertProvince(SIN_CAPITAL);
    }

    @Test
    void rejectsAProvinceWhoseCommunityDoesNotExist() {
        when(catalog.community(COMUNIDAD)).thenReturn(Optional.empty());

        assertInvalid(() -> service.createProvince("98", "Provincia de prueba", "01", 1),
                "La comunidad indicada no existe.");

        verify(catalog, never()).insertProvince(any());
    }

    @Test
    void rejectsAProvinceWhoseZoneDoesNotExist() {
        when(catalog.community(COMUNIDAD)).thenReturn(Optional.of(ANDALUCIA));
        when(catalog.zone(99L)).thenReturn(Optional.empty());

        assertInvalid(() -> service.createProvince("98", "Provincia de prueba", "01", 99),
                "La zona indicada no existe.");

        verify(catalog, never()).insertProvince(any());
    }

    @Test
    void rejectsANonPositiveZoneBeforeLookingItUp() {
        assertInvalidTerritory(() -> service.createProvince("98", "Provincia de prueba", "01", 0),
                "El identificador de zona debe ser un entero positivo.");

        verifyNoInteractions(catalog);
    }

    @Test
    void rejectsAProvinceWhoseCapitalDoesNotExist() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));
        when(catalog.municipalityRef(CAPITAL)).thenReturn(Optional.empty());

        assertInvalid(() -> service.updateProvince("98", null, null, null, true, "98001"),
                "La capital debe ser un municipio de la propia provincia.");

        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void rejectsAForeignCapitalBeforeResolvingTheOtherReferences() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));

        assertInvalidTerritory(() -> service.updateProvince("98", null, "16", 99L, true, "03014"),
                "La capital debe ser un municipio de la propia provincia.");

        verify(catalog, never()).community(any());
        verify(catalog, never()).zone(99L);
        verify(catalog, never()).municipalityRef(any());
        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void resolvesTheReferencesBeforeLookingUpANewCapitalOfTheSameProvince() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));
        when(catalog.zone(99L)).thenReturn(Optional.empty());

        assertInvalid(() -> service.updateProvince("98", null, null, 99L, true, "98001"),
                "La zona indicada no existe.");

        verify(catalog, never()).municipalityRef(any());
        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void rejectsAnExcludedCommunityBeforeTheCapitalOfThePatch() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));

        assertInvalidTerritory(() -> service.updateProvince("98", null, "04", null, true, "03014"),
                "El territorio queda fuera de la cobertura peninsular.");

        verify(catalog, never()).municipalityRef(any());
        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void rejectsAnExcludedProvinceCodeBeforeLookingItUp() {
        assertInvalidTerritory(() -> service.createProvince("35", "Provincia de prueba", "98", 1),
                "El territorio queda fuera de la cobertura peninsular.");

        verifyNoInteractions(catalog);
    }

    @Test
    void rejectsAnExcludedCommunityBeforeLookingItUp() {
        assertInvalidTerritory(() -> service.createProvince("98", "Provincia de prueba", "04", 1),
                "El territorio queda fuera de la cobertura peninsular.");

        verifyNoInteractions(catalog);
    }

    @Test
    void createsAMunicipalityOfAnExistingProvince() {
        when(catalog.provinceRef(PROVINCIA)).thenReturn(Optional.of(PROVINCIA_REF));

        MunicipalityResponse result = service.createMunicipality("98001", "Municipio de prueba", "98");

        assertThat(result).isEqualTo(new MunicipalityResponse("98001", "Municipio de prueba", "98"));
        verify(catalog).insertMunicipality(
                new Municipality(new MunicipalityCode("98001"), "Municipio de prueba", PROVINCIA_REF));
    }

    @Test
    void rejectsAMunicipalityWhoseProvinceDoesNotExist() {
        when(catalog.provinceRef(PROVINCIA)).thenReturn(Optional.empty());

        assertInvalid(() -> service.createMunicipality("98001", "Municipio de prueba", "98"),
                "El código del municipio debe empezar por el de su provincia existente.");

        verify(catalog, never()).insertMunicipality(any());
    }

    @Test
    void rejectsAMunicipalityWhoseCodeDoesNotStartWithItsProvince() {
        when(catalog.provinceRef(PROVINCIA)).thenReturn(Optional.of(PROVINCIA_REF));

        assertInvalidTerritory(() -> service.createMunicipality("97001", "Municipio de prueba", "98"),
                "El código del municipio debe empezar por el de su provincia existente.");

        verify(catalog, never()).insertMunicipality(any());
    }

    @Test
    void rejectsAMunicipalityOfAnExcludedProvinceBeforeLookingItUp() {
        assertInvalidTerritory(() -> service.createMunicipality("51001", "Ceuta", "51"),
                "El territorio queda fuera de la cobertura peninsular.");

        verifyNoInteractions(catalog);
    }

    @Test
    void opensCommunitiesAndProvincesFromTheRepository() {
        CommunityDetail community = new CommunityDetail(ANDALUCIA, List.of(ACTUAL));
        ProvinceDetail province = new ProvinceDetail(SIN_CAPITAL, List.of());
        when(catalog.communityDetail(COMUNIDAD)).thenReturn(Optional.of(community));
        when(catalog.provinceDetail(PROVINCIA)).thenReturn(Optional.of(province));

        assertThat(service.communityDetail("01")).isSameAs(community);
        assertThat(service.provinceDetail("98")).isSameAs(province);
    }

    @Test
    void reportsAMissingProvinceInsteadOfOpeningIt() {
        when(catalog.provinceDetail(PROVINCIA)).thenReturn(Optional.empty());

        assertMissing(() -> service.provinceDetail("98"));
    }

    @Test
    void listsTheMunicipalitiesOfAnOpenProvince() {
        var municipality = new Municipality(CAPITAL, "Capital", PROVINCIA_REF);
        when(catalog.provinceDetail(PROVINCIA))
                .thenReturn(Optional.of(new ProvinceDetail(SIN_CAPITAL, List.of(municipality))));

        assertThat(service.provinceMunicipalities("98"))
                .containsExactly(new MunicipalityResponse("98001", "Capital", "98"));
    }

    @Test
    void declaresReadOnlyTransactionsForReadsAndReadWriteForChanges() {
        Transactional classTransaction = CatalogServiceImpl.class.getAnnotation(Transactional.class);

        assertThat(classTransaction).as("@Transactional de la clase").isNotNull();
        assertThat(classTransaction.readOnly()).isTrue();

        for (Method method : CatalogServiceImpl.class.getDeclaredMethods()) {
            if (!Modifier.isPublic(method.getModifiers()) || method.isSynthetic()) {
                continue;
            }
            String name = method.getName();
            assertThat(READS.contains(name) ^ CHANGES.contains(name)).as("operación sin clasificar: " + name)
                    .isTrue();
            Transactional transactional = method.getAnnotation(Transactional.class);
            boolean readOnly = transactional == null || transactional.readOnly();
            assertThat(readOnly).as(name).isEqualTo(READS.contains(name));
        }
    }

    @Test
    void reportsAMissingRecordWhenADeleteAffectsNoRow() {
        when(catalog.deleteCommunity("98")).thenReturn(0);
        when(catalog.deleteProvince("98")).thenReturn(0);
        when(catalog.deleteMunicipality("98001")).thenReturn(0);

        assertMissing(() -> service.deleteCommunity("98"));
        assertMissing(() -> service.deleteProvince("98"));
        assertMissing(() -> service.deleteMunicipality("98001"));
    }

    @Test
    void deletesWithoutErrorWhenARowIsAffected() {
        when(catalog.deleteCommunity("98")).thenReturn(1);
        when(catalog.deleteProvince("98")).thenReturn(1);
        when(catalog.deleteMunicipality("98001")).thenReturn(1);

        service.deleteCommunity("98");
        service.deleteProvince("98");
        service.deleteMunicipality("98001");
    }

    @Test
    void createsACommunityFromTheNormalizedDomainObject() {
        CommunityResponse result = service.createCommunity("98", "  Comunidad de prueba  ");

        assertThat(result).isEqualTo(new CommunityResponse("98", "Comunidad de prueba"));
        verify(catalog).insertCommunity(new AutonomousCommunity(new CommunityCode("98"), "Comunidad de prueba"));
    }

    @Test
    void renamesACommunityFromItsLockedRecord() {
        CommunityCode code = new CommunityCode("98");
        when(catalog.lockCommunity(code)).thenReturn(Optional.of(new AutonomousCommunity(code, "Nombre viejo")));

        CommunityResponse result = service.renameCommunity("98", "  Nombre nuevo  ");

        assertThat(result).isEqualTo(new CommunityResponse("98", "Nombre nuevo"));
        verify(catalog).renameCommunity(new AutonomousCommunity(code, "Nombre nuevo"));
    }

    @Test
    void reportsAMissingCommunityInsteadOfRenamingIt() {
        when(catalog.lockCommunity(new CommunityCode("98"))).thenReturn(Optional.empty());

        assertMissing(() -> service.renameCommunity("98", "Nombre nuevo"));

        verify(catalog, never()).renameCommunity(any());
    }

    @Test
    void renamesAMunicipalityKeepingItsProvince() {
        when(catalog.lockMunicipality(CAPITAL))
                .thenReturn(Optional.of(new Municipality(CAPITAL, "Nombre viejo", PROVINCIA_REF)));

        MunicipalityResponse result = service.renameMunicipality("98001", "  Nombre nuevo  ");

        assertThat(result).isEqualTo(new MunicipalityResponse("98001", "Nombre nuevo", "98"));
        verify(catalog).renameMunicipality(new Municipality(CAPITAL, "Nombre nuevo", PROVINCIA_REF));
    }

    @Test
    void mapsCommunitiesAndProvincesToTheirResponse() {
        when(catalog.community(COMUNIDAD)).thenReturn(Optional.of(ANDALUCIA));
        when(catalog.province(PROVINCIA)).thenReturn(Optional.of(ACTUAL));

        assertThat(service.community("01")).isEqualTo(new CommunityResponse("01", "Andalucía"));
        assertThat(service.province("98"))
                .isEqualTo(new ProvinceResponse("98", "Provincia de prueba", "01", 1, "98001", "14021"));
    }

    @Test
    void reportsMissingRecordsInsteadOfReadingThem() {
        when(catalog.community(COMUNIDAD)).thenReturn(Optional.empty());
        when(catalog.province(PROVINCIA)).thenReturn(Optional.empty());
        when(catalog.municipality("98001")).thenReturn(Optional.empty());

        assertMissing(() -> service.community("01"));
        assertMissing(() -> service.province("98"));
        assertMissing(() -> service.municipality("98001"));
    }

    @Test
    void mapsZonesToTheirResponse() {
        when(catalog.zones()).thenReturn(List.of(ZONA_1));

        assertThat(service.zones()).containsExactly(new LogisticZoneResponse(1, "Andalucía", "14021"));
    }

    private static LogisticZone zona(long id, String name, String center) {
        return new LogisticZone(id, name, new MunicipalityRef(new MunicipalityCode(center), "Centro"));
    }

    private static void assertMissing(ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOf(CatalogException.class)
                .satisfies(error -> assertThat(((CatalogException) error).isMissing()).isTrue());
    }

    private static void assertInvalid(ThrowingCallable call, String message) {
        assertThatThrownBy(call).isInstanceOf(CatalogException.class).hasMessage(message);
    }

    private static void assertInvalidTerritory(ThrowingCallable call, String message) {
        assertThatThrownBy(call).isInstanceOf(InvalidTerritory.class).hasMessage(message);
    }
}
