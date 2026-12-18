package es.transporteslevante.modules.logistics.internal.domain.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.inOrder;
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
import org.mockito.InOrder;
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
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
import es.transporteslevante.modules.logistics.internal.persistence.repository.CatalogRepository;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityListingView;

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

    /** Respuesta del listado que el repositorio devuelve tras un cambio. */
    private static final ProvinceResponse PROVINCIA_LISTADA = new ProvinceResponse("98", "Provincia de prueba",
            "01", 1, "98001", "14021", "Capital", "Andalucía", 1, false, "tiene 1 municipio");

    private static final MunicipalityResponse MUNICIPIO_LISTADO =
            new MunicipalityResponse("98001", "Nombre nuevo", "98", true, null, false);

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
        when(catalog.provinceListing("98")).thenReturn(Optional.of(PROVINCIA_LISTADA));

        ProvinceResponse result = service.updateProvince("98", null, null, null, false, null);

        assertThat(result).isEqualTo(PROVINCIA_LISTADA);
        verify(catalog).updateProvince(ACTUAL);
    }

    @Test
    void changesOnlyTheFieldsThePatchSends() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.zone(2L)).thenReturn(Optional.of(ZONA_2));
        when(catalog.provinceListing("98")).thenReturn(Optional.of(PROVINCIA_LISTADA));

        service.updateProvince("98", "Provincia editada", null, 2L, false, null);

        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia editada", ANDALUCIA, ZONA_2, CAPITAL_REF));
    }

    @Test
    void changesTheCommunityThePatchSends() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.community(new CommunityCode("16"))).thenReturn(Optional.of(PAIS_VASCO));
        when(catalog.provinceListing("98")).thenReturn(Optional.of(PROVINCIA_LISTADA));

        service.updateProvince("98", null, "16", null, false, null);

        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia de prueba", PAIS_VASCO, ZONA_1, CAPITAL_REF));
    }

    @Test
    void rejectsRetiringAnAssignedCapitalWithoutTouchingTheProvince() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));

        assertInvalid(() -> service.updateProvince("98", null, null, null, true, null),
                "Una capital asignada no se retira: sustitúyela por otro municipio de la provincia.");

        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void acceptsANullCapitalWhileTheProvinceHasNone() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));
        when(catalog.provinceListing("98")).thenReturn(Optional.of(PROVINCIA_LISTADA));

        service.updateProvince("98", null, null, null, true, null);

        verify(catalog).updateProvince(SIN_CAPITAL);
    }

    @Test
    void substitutesTheCapitalThePatchSends() {
        MunicipalityRef nueva = new MunicipalityRef(new MunicipalityCode("98002"), "Nueva");
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.municipalityRef(new MunicipalityCode("98002"))).thenReturn(Optional.of(nueva));
        when(catalog.provinceListing("98")).thenReturn(Optional.of(PROVINCIA_LISTADA));

        ProvinceResponse result = service.updateProvince("98", null, null, null, true, "98002");

        assertThat(result).isEqualTo(PROVINCIA_LISTADA);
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

        // Recién creada: sin municipios ni capital, con el nombre de su zona y su centro.
        assertThat(result).isEqualTo(new ProvinceResponse("98", "Provincia de prueba", "01", 1, null, "14021",
                null, "Andalucía", 0, true, null));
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

        // Recién creado: no es capital ni centro de zona.
        assertThat(result).isEqualTo(new MunicipalityResponse("98001", "Municipio de prueba", "98", true, null, false));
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
    void listsTheMunicipalitiesOfAnExistingProvince() {
        when(catalog.provinceRef(PROVINCIA)).thenReturn(Optional.of(PROVINCIA_REF));
        when(catalog.municipalitiesOfProvince("98")).thenReturn(List.of(MUNICIPIO_LISTADO));

        assertThat(service.provinceMunicipalities("98")).containsExactly(MUNICIPIO_LISTADO);
    }

    @Test
    void reportsAMissingProvinceInsteadOfListingItsMunicipalities() {
        when(catalog.provinceRef(PROVINCIA)).thenReturn(Optional.empty());

        assertMissing(() -> service.provinceMunicipalities("98"));

        verify(catalog, never()).municipalitiesOfProvince(any());
    }

    @Test
    void asksTheRepositoryForTheMunicipalPageWithItsOrder() {
        var orden = MunicipalityOrder.BY_NAME;
        service.municipalities("98", "a", 3, 25, orden);

        verify(catalog).municipalities("98", "a", 3, 25, orden);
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
        assertMissing(() -> service.deleteMunicipality("98001", false));
    }

    @Test
    void deletesWithoutErrorWhenARowIsAffected() {
        when(catalog.deleteCommunity("98")).thenReturn(1);
        when(catalog.deleteProvince("98")).thenReturn(1);
        when(catalog.deleteMunicipality("98001")).thenReturn(1);

        service.deleteCommunity("98");
        service.deleteProvince("98");
        service.deleteMunicipality("98001", false);
    }

    @Test
    void anOrdinaryDeleteDoesNotTakeLocks() {
        when(catalog.deleteMunicipality("98001")).thenReturn(1);

        service.deleteMunicipality("98001", false);

        verify(catalog, never()).lockProvince(any());
        verify(catalog, never()).lockMunicipality(any());
        verify(catalog, never()).clearCapital(any());
    }

    @Test
    void deletesTheLastCapitalAfterLockingProvinceAndMunicipalityAndClearingTheCapital() {
        Municipality municipio = new Municipality(CAPITAL, "Capital", PROVINCIA_REF);
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.lockMunicipality(CAPITAL)).thenReturn(Optional.of(municipio));
        when(catalog.municipalityListing("98001"))
                .thenReturn(Optional.of(new MunicipalityListingView("98001", "Capital", "98", 1, 1, null)));
        when(catalog.deleteMunicipality("98001")).thenReturn(1);

        service.deleteMunicipality("98001", true);

        // La provincia se bloquea antes que el municipio y la capital se retira antes de la baja.
        InOrder orden = inOrder(catalog);
        orden.verify(catalog).lockProvince(PROVINCIA);
        orden.verify(catalog).lockMunicipality(CAPITAL);
        orden.verify(catalog).municipalityListing("98001");
        orden.verify(catalog).clearCapital(PROVINCIA);
        orden.verify(catalog).deleteMunicipality("98001");
    }

    @Test
    void anExceptionalRequestDeletesAnOrdinaryMunicipalityWithoutRetiringAnyCapital() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));
        when(catalog.lockMunicipality(CAPITAL)).thenReturn(Optional.of(new Municipality(CAPITAL, "Uno", PROVINCIA_REF)));
        when(catalog.municipalityListing("98001"))
                .thenReturn(Optional.of(new MunicipalityListingView("98001", "Uno", "98", 2, 0, null)));
        when(catalog.deleteMunicipality("98001")).thenReturn(1);

        service.deleteMunicipality("98001", true);

        verify(catalog).deleteMunicipality("98001");
        verify(catalog, never()).clearCapital(any());
    }

    @Test
    void rejectsAnExceptionalRequestWhenTheCapitalIsNoLongerTheLastMunicipality() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.lockMunicipality(CAPITAL)).thenReturn(Optional.of(new Municipality(CAPITAL, "Uno", PROVINCIA_REF)));
        when(catalog.municipalityListing("98001"))
                .thenReturn(Optional.of(new MunicipalityListingView("98001", "Uno", "98", 2, 1, null)));

        assertConflict(() -> service.deleteMunicipality("98001", true),
                "El municipio no se puede eliminar: es la capital de su provincia.");

        verify(catalog, never()).clearCapital(any());
        verify(catalog, never()).deleteMunicipality(any());
    }

    @Test
    void rejectsAnExceptionalRequestWhenAnotherDependencyRemains() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.lockMunicipality(CAPITAL)).thenReturn(Optional.of(new Municipality(CAPITAL, "Uno", PROVINCIA_REF)));
        when(catalog.municipalityListing("98001"))
                .thenReturn(Optional.of(new MunicipalityListingView("98001", "Uno", "98", 1, 1, "Norte")));

        assertConflict(() -> service.deleteMunicipality("98001", true),
                "El municipio no se puede eliminar: es la capital y el último municipio de su provincia"
                        + " y es el centro de la zona logística Norte.");

        verify(catalog, never()).clearCapital(any());
        verify(catalog, never()).deleteMunicipality(any());
    }

    @Test
    void reportsAMissingMunicipalityInsteadOfDeletingItExplicitly() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.lockMunicipality(CAPITAL)).thenReturn(Optional.empty());

        assertMissing(() -> service.deleteMunicipality("98001", true));

        verify(catalog, never()).clearCapital(any());
        verify(catalog, never()).deleteMunicipality(any());
    }

    @Test
    void letsTheDeleteFailurePropagateAfterRetiringTheCapital() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.lockMunicipality(CAPITAL)).thenReturn(Optional.of(new Municipality(CAPITAL, "Uno", PROVINCIA_REF)));
        when(catalog.municipalityListing("98001"))
                .thenReturn(Optional.of(new MunicipalityListingView("98001", "Uno", "98", 1, 1, null)));
        doThrow(new IllegalStateException("fallo inyectado")).when(catalog).deleteMunicipality("98001");

        assertThatThrownBy(() -> service.deleteMunicipality("98001", true)).isInstanceOf(IllegalStateException.class)
                .hasMessage("fallo inyectado");

        // La excepción sale de la operación: la transacción de lectura y escritura se deshace entera.
        verify(catalog).clearCapital(PROVINCIA);
    }

    @Test
    void createsACommunityFromTheNormalizedDomainObject() {
        CommunityResponse result = service.createCommunity("98", "  Comunidad de prueba  ");

        // Recién creada: sin provincias, se puede eliminar.
        assertThat(result).isEqualTo(new CommunityResponse("98", "Comunidad de prueba", 0, true, null));
        verify(catalog).insertCommunity(new AutonomousCommunity(new CommunityCode("98"), "Comunidad de prueba"));
    }

    @Test
    void renamesACommunityFromItsLockedRecord() {
        CommunityCode code = new CommunityCode("98");
        CommunityResponse listada = new CommunityResponse("98", "Nombre nuevo", 2, false, "tiene 2 provincias");
        when(catalog.lockCommunity(code)).thenReturn(Optional.of(new AutonomousCommunity(code, "Nombre viejo")));
        when(catalog.communityListing("98")).thenReturn(Optional.of(listada));

        CommunityResponse result = service.renameCommunity("98", "  Nombre nuevo  ");

        assertThat(result).isEqualTo(listada);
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
        when(catalog.municipalityListing("98001"))
                .thenReturn(Optional.of(new MunicipalityListingView("98001", "Nombre nuevo", "98", 2, 0, null)));

        MunicipalityResponse result = service.renameMunicipality("98001", "  Nombre nuevo  ");

        assertThat(result).isEqualTo(MUNICIPIO_LISTADO);
        verify(catalog).renameMunicipality(new Municipality(CAPITAL, "Nombre nuevo", PROVINCIA_REF));
    }

    @Test
    void mapsCommunitiesAndProvincesToTheirResponse() {
        CommunityResponse comunidad = new CommunityResponse("01", "Andalucía", 8, false, "tiene 8 provincias");
        when(catalog.communityListing("01")).thenReturn(Optional.of(comunidad));
        when(catalog.provinceListing("98")).thenReturn(Optional.of(PROVINCIA_LISTADA));

        assertThat(service.community("01")).isEqualTo(comunidad);
        assertThat(service.province("98")).isEqualTo(PROVINCIA_LISTADA);
    }

    @Test
    void reportsMissingRecordsInsteadOfReadingThem() {
        when(catalog.communityListing("01")).thenReturn(Optional.empty());
        when(catalog.provinceListing("98")).thenReturn(Optional.empty());
        when(catalog.municipalityListing("98001")).thenReturn(Optional.empty());

        assertMissing(() -> service.community("01"));
        assertMissing(() -> service.province("98"));
        assertMissing(() -> service.municipality("98001"));
    }

    @Test
    void mapsAMunicipalityWithItsDeletionStatus() {
        when(catalog.municipalityListing("98002")).thenReturn(Optional.of(
                new MunicipalityListingView("98002", "Capital", "98", 1, 1, null)));

        assertThat(service.municipality("98002"))
                .isEqualTo(new MunicipalityResponse("98002", "Capital", "98", false, "es la capital y el último municipio de su provincia", true));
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

    private static void assertConflict(ThrowingCallable call, String message) {
        assertThatThrownBy(call).isInstanceOf(CatalogException.class).hasMessage(message)
                .satisfies(error -> assertThat(((CatalogException) error).isConflict()).isTrue());
    }
}
