package es.transporteslevante.modules.logistics.internal.domain.service.impl;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.util.List;
import java.util.Optional;

import org.assertj.core.api.ThrowableAssert.ThrowingCallable;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.persistence.repository.CatalogRepository;

/**
 * Lógica de {@link CatalogServiceImpl} aislada de Spring y de MariaDB: el
 * repositorio es un doble. No acredita transacciones, proxy ni contrato HTTP,
 * que cubre la prueba de integración.
 */
@ExtendWith(MockitoExtension.class)
class CatalogServiceImplTest {

    private static final ProvinceCode PROVINCIA = new ProvinceCode("98");
    private static final CommunityCode COMUNIDAD = new CommunityCode("01");
    private static final MunicipalityCode CAPITAL = new MunicipalityCode("98001");

    private static final Province ACTUAL = new Province(PROVINCIA, "Provincia de prueba", COMUNIDAD, 1, CAPITAL);
    private static final Province SIN_CAPITAL = new Province(PROVINCIA, "Provincia de prueba", COMUNIDAD, 1, null);

    private static final CommunityResponse COMUNIDAD_RESPUESTA = new CommunityResponse("01", "Andalucía");
    private static final MunicipalityResponse CAPITAL_RESPUESTA =
            new MunicipalityResponse("98001", "Capital", "98");
    private static final ProvinceResponse PROVINCIA_SIN_CAPITAL =
            new ProvinceResponse("98", "Provincia de prueba", "01", 1, null, "14021");
    private static final ProvinceResponse PROVINCIA_CON_CAPITAL =
            new ProvinceResponse("98", "Provincia de prueba", "01", 1, "98001", "14021");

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
        when(catalog.community("01")).thenReturn(Optional.of(COMUNIDAD_RESPUESTA));
        when(catalog.zoneExists(1L)).thenReturn(true);
        when(catalog.municipality("98001")).thenReturn(Optional.of(CAPITAL_RESPUESTA));
        when(catalog.province("98")).thenReturn(Optional.of(PROVINCIA_CON_CAPITAL));

        ProvinceResponse result = service.updateProvince("98", null, null, null, false, null);

        assertThat(result).isEqualTo(PROVINCIA_CON_CAPITAL);
        verify(catalog).updateProvince(ACTUAL);
    }

    @Test
    void changesOnlyTheFieldsThePatchSends() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.community("01")).thenReturn(Optional.of(COMUNIDAD_RESPUESTA));
        when(catalog.zoneExists(2L)).thenReturn(true);
        when(catalog.municipality("98001")).thenReturn(Optional.of(CAPITAL_RESPUESTA));
        when(catalog.province("98")).thenReturn(Optional.of(PROVINCIA_CON_CAPITAL));

        service.updateProvince("98", "Provincia editada", null, 2L, false, null);

        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia editada", COMUNIDAD, 2, CAPITAL));
    }

    @Test
    void changesTheCommunityThePatchSends() {
        CommunityCode otra = new CommunityCode("16");
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.community("16")).thenReturn(Optional.of(new CommunityResponse("16", "País Vasco")));
        when(catalog.zoneExists(1L)).thenReturn(true);
        when(catalog.municipality("98001")).thenReturn(Optional.of(CAPITAL_RESPUESTA));
        when(catalog.province("98")).thenReturn(Optional.of(PROVINCIA_CON_CAPITAL));

        service.updateProvince("98", null, "16", null, false, null);

        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia de prueba", otra, 1, CAPITAL));
    }

    @Test
    void clearsTheCapitalOnlyWhenThePatchSendsItAsNull() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(ACTUAL));
        when(catalog.community("01")).thenReturn(Optional.of(COMUNIDAD_RESPUESTA));
        when(catalog.zoneExists(1L)).thenReturn(true);
        when(catalog.province("98")).thenReturn(Optional.of(PROVINCIA_SIN_CAPITAL));

        ProvinceResponse result = service.updateProvince("98", null, null, null, true, null);

        assertThat(result).isEqualTo(PROVINCIA_SIN_CAPITAL);
        verify(catalog).updateProvince(SIN_CAPITAL);
    }

    @Test
    void setsTheCapitalThePatchSends() {
        MunicipalityCode nueva = new MunicipalityCode("98002");
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));
        when(catalog.community("01")).thenReturn(Optional.of(COMUNIDAD_RESPUESTA));
        when(catalog.zoneExists(1L)).thenReturn(true);
        ProvinceResponse guardada =
                new ProvinceResponse("98", "Provincia de prueba", "01", 1, "98002", "14021");
        when(catalog.municipality("98002"))
                .thenReturn(Optional.of(new MunicipalityResponse("98002", "Nueva", "98")));
        when(catalog.province("98")).thenReturn(Optional.of(guardada));

        ProvinceResponse result = service.updateProvince("98", null, null, null, true, "98002");

        assertThat(result).isEqualTo(guardada);
        verify(catalog).updateProvince(new Province(PROVINCIA, "Provincia de prueba", COMUNIDAD, 1, nueva));
    }

    @Test
    void reportsAMissingProvinceInsteadOfUpdatingIt() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.empty());

        assertMissing(() -> service.updateProvince("98", "Provincia editada", null, null, false, null));

        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void createsAProvinceWithoutCapitalAndReturnsTheStoredOne() {
        when(catalog.community("01")).thenReturn(Optional.of(COMUNIDAD_RESPUESTA));
        when(catalog.zoneExists(1L)).thenReturn(true);
        when(catalog.province("98")).thenReturn(Optional.of(PROVINCIA_SIN_CAPITAL));

        ProvinceResponse result = service.createProvince("98", "Provincia de prueba", "01", 1);

        assertThat(result).isEqualTo(PROVINCIA_SIN_CAPITAL);
        verify(catalog).insertProvince(SIN_CAPITAL);
    }

    @Test
    void rejectsAProvinceWhoseCommunityDoesNotExist() {
        when(catalog.community("01")).thenReturn(Optional.empty());

        assertInvalid(() -> service.createProvince("98", "Provincia de prueba", "01", 1),
                "La comunidad indicada no existe.");

        verify(catalog, never()).insertProvince(any());
    }

    @Test
    void rejectsAProvinceWhoseZoneDoesNotExist() {
        when(catalog.community("01")).thenReturn(Optional.of(COMUNIDAD_RESPUESTA));
        when(catalog.zoneExists(99L)).thenReturn(false);

        assertInvalid(() -> service.createProvince("98", "Provincia de prueba", "01", 99),
                "La zona indicada no existe.");

        verify(catalog, never()).insertProvince(any());
    }

    @Test
    void rejectsAProvinceWhoseCapitalDoesNotExist() {
        when(catalog.lockProvince(PROVINCIA)).thenReturn(Optional.of(SIN_CAPITAL));
        when(catalog.community("01")).thenReturn(Optional.of(COMUNIDAD_RESPUESTA));
        when(catalog.zoneExists(1L)).thenReturn(true);
        when(catalog.municipality("98001")).thenReturn(Optional.empty());

        assertInvalid(() -> service.updateProvince("98", null, null, null, true, "98001"),
                "La capital debe ser un municipio de la propia provincia.");

        verify(catalog, never()).updateProvince(any());
    }

    @Test
    void createsAMunicipalityOfAnExistingProvince() {
        when(catalog.province("98")).thenReturn(Optional.of(PROVINCIA_SIN_CAPITAL));

        MunicipalityResponse result = service.createMunicipality("98001", "Municipio de prueba", "98");

        assertThat(result).isEqualTo(new MunicipalityResponse("98001", "Municipio de prueba", "98"));
        verify(catalog).insertMunicipality(
                new Municipality(new MunicipalityCode("98001"), "Municipio de prueba", PROVINCIA));
    }

    @Test
    void rejectsAMunicipalityWhoseProvinceDoesNotExist() {
        when(catalog.province("98")).thenReturn(Optional.empty());

        assertInvalid(() -> service.createMunicipality("98001", "Municipio de prueba", "98"),
                "El código del municipio debe empezar por el de su provincia existente.");

        verify(catalog, never()).insertMunicipality(any());
    }

    @Test
    void requiresAnExistingProvinceToListItsMunicipalities() {
        when(catalog.province("98")).thenReturn(Optional.empty());

        assertMissing(() -> service.provinceMunicipalities("98"));

        verify(catalog, never()).provinceMunicipalities(any());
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
    void mapsZonesToTheirResponse() {
        when(catalog.zones()).thenReturn(List.of(new LogisticZone(1, "Andalucía", new MunicipalityCode("14021"))));

        assertThat(service.zones()).containsExactly(new LogisticZoneResponse(1, "Andalucía", "14021"));
    }

    private static void assertMissing(ThrowingCallable call) {
        assertThatThrownBy(call).isInstanceOf(CatalogException.class)
                .satisfies(error -> assertThat(((CatalogException) error).isMissing()).isTrue());
    }

    private static void assertInvalid(ThrowingCallable call, String message) {
        assertThatThrownBy(call).isInstanceOf(CatalogException.class).hasMessage(message);
    }
}
