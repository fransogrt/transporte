package es.transporteslevante.modules.logistics.internal.application.usecase;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoMoreInteractions;
import static org.mockito.Mockito.when;

import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.tngtech.archunit.core.domain.JavaClass;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Los casos de uso del catálogo, aislados de Spring y de MariaDB: el servicio
 * es un doble. Comprueba que cada uno delega en la interfaz del servicio con los
 * mismos argumentos, que es un componente de Spring cuyo único punto de entrada
 * es {@code execute}, y qué transacción declara cada uno: solo lectura las
 * consultas y lectura y escritura los cambios. No acredita el efecto de esas
 * transacciones en ejecución, ni el proxy, que cubren las pruebas de integración.
 */
@ExtendWith(MockitoExtension.class)
class CatalogUseCasesTest {

    private static final String USE_CASES = "es.transporteslevante.modules.logistics.internal.application.usecase";

    /** Consultas: su transacción es de solo lectura. */
    private static final List<Class<?>> READS = List.of(
            ListCommunitiesUseCase.class, GetCommunityUseCase.class, ListProvincesUseCase.class,
            GetProvinceUseCase.class, ListProvinceMunicipalitiesUseCase.class, ListMunicipalitiesUseCase.class,
            GetMunicipalityUseCase.class, ListZonesUseCase.class);

    /** Cambios: su transacción es de lectura y escritura. */
    private static final List<Class<?>> CHANGES = List.of(
            CreateCommunityUseCase.class, RenameCommunityUseCase.class, DeleteCommunityUseCase.class,
            CreateProvinceUseCase.class, UpdateProvinceUseCase.class, DeleteProvinceUseCase.class,
            CreateMunicipalityUseCase.class, UpdateMunicipalityUseCase.class, DeleteMunicipalityUseCase.class);

    @Mock
    private CatalogService catalog;

    @Test
    void everyUseCaseOfThePackageIsClassifiedAsAReadOrAChange() {
        Set<Class<?>> present = new ClassFileImporter()
                .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
                .importPackages(USE_CASES).stream().map(JavaClass::reflect).collect(Collectors.toSet());

        // Un caso de uso nuevo sin clasificar falla aquí: la lista sale del paquete, no de una constante.
        assertThat(allUseCases()).doesNotHaveDuplicates();
        assertThat(present).containsExactlyInAnyOrderElementsOf(allUseCases());
    }

    @Test
    void eachUseCaseIsASpringComponentWhoseOnlyCollaboratorAndEntryPointAreTheServiceAndExecute() {
        for (Class<?> useCase : allUseCases()) {
            String name = useCase.getSimpleName();
            // El proxy de transacción subclasa la clase e intercepta execute: ninguno puede ser final.
            assertThat(useCase.isAnnotationPresent(Component.class)).as(name + " es un componente").isTrue();
            assertThat(Modifier.isFinal(useCase.getModifiers())).as(name + " no es final").isFalse();
            assertThat(useCase.getDeclaredConstructors()).as(name + " tiene un solo constructor").hasSize(1);
            assertThat(useCase.getDeclaredConstructors()[0].getParameterTypes())
                    .as(name + " solo colabora con CatalogService").containsExactly(CatalogService.class);

            List<Method> entryPoints = new ArrayList<>();
            for (Method method : useCase.getDeclaredMethods()) {
                if (!method.isSynthetic() && Modifier.isPublic(method.getModifiers())) {
                    entryPoints.add(method);
                }
            }
            assertThat(entryPoints).as(name + " expone un único punto de entrada").hasSize(1);
            assertThat(entryPoints.get(0).getName()).as(name).isEqualTo("execute");
            assertThat(Modifier.isFinal(entryPoints.get(0).getModifiers()))
                    .as(name + ".execute no es final").isFalse();
        }
    }

    @Test
    void readsDeclareAReadOnlyTransactionAndChangesAReadWriteOne() {
        for (Class<?> useCase : READS) {
            assertThat(transactionOf(useCase).readOnly()).as(useCase.getSimpleName()).isTrue();
        }
        for (Class<?> useCase : CHANGES) {
            assertThat(transactionOf(useCase).readOnly()).as(useCase.getSimpleName()).isFalse();
        }
    }

    @Test
    void communityUseCasesDelegateToTheService() {
        var listed = new CommunityResponse("01", "Andalucía", 8, false, "tiene 8 provincias");
        var created = new CommunityResponse("97", "Nueva", 0, true, null);
        var renamed = new CommunityResponse("01", "Renombrada", 8, false, "tiene 8 provincias");
        when(catalog.communities()).thenReturn(List.of(listed));
        when(catalog.community("01")).thenReturn(listed);
        when(catalog.createCommunity("97", "Nueva")).thenReturn(created);
        when(catalog.renameCommunity("01", "Renombrada")).thenReturn(renamed);

        assertThat(new ListCommunitiesUseCase(catalog).execute()).containsExactly(listed);
        assertThat(new GetCommunityUseCase(catalog).execute("01")).isSameAs(listed);
        assertThat(new CreateCommunityUseCase(catalog).execute("97", "Nueva")).isSameAs(created);
        assertThat(new RenameCommunityUseCase(catalog).execute("01", "Renombrada")).isSameAs(renamed);
        new DeleteCommunityUseCase(catalog).execute("01");

        verify(catalog).communities();
        verify(catalog).community("01");
        verify(catalog).createCommunity("97", "Nueva");
        verify(catalog).renameCommunity("01", "Renombrada");
        verify(catalog).deleteCommunity("01");
        verifyNoMoreInteractions(catalog);
    }

    @Test
    void provinceUseCasesDelegateToTheService() {
        var province = new ProvinceResponse("04", "Almería", "01", 2L, "04013", "46250", "Almería", "Levante", 1,
                false, "tiene 1 municipio", null, null);
        var municipalities = List.of(
                new MunicipalityResponse("04013", "Almería", "04", false, "es la capital de su provincia", false, null, false));
        when(catalog.provinces("01")).thenReturn(List.of(province));
        when(catalog.province("04")).thenReturn(province);
        when(catalog.provinceMunicipalities("04")).thenReturn(municipalities);
        when(catalog.createProvince("98", "Nueva", "01", 2L)).thenReturn(province);
        when(catalog.updateProvince("04", "Renombrada", null, 99L, true, "04020", null)).thenReturn(province);

        assertThat(new ListProvincesUseCase(catalog).execute("01")).containsExactly(province);
        assertThat(new GetProvinceUseCase(catalog).execute("04")).isSameAs(province);
        assertThat(new ListProvinceMunicipalitiesUseCase(catalog).execute("04")).isSameAs(municipalities);
        assertThat(new CreateProvinceUseCase(catalog).execute("98", "Nueva", "01", 2L)).isSameAs(province);
        assertThat(new UpdateProvinceUseCase(catalog).execute("04", "Renombrada", null, 99L, true, "04020", null))
                .isSameAs(province);
        new DeleteProvinceUseCase(catalog).execute("04");

        verify(catalog).provinces("01");
        verify(catalog).province("04");
        verify(catalog).provinceMunicipalities("04");
        verify(catalog).createProvince("98", "Nueva", "01", 2L);
        verify(catalog).updateProvince("04", "Renombrada", null, 99L, true, "04020", null);
        verify(catalog).deleteProvince("04");
        verifyNoMoreInteractions(catalog);
    }

    @Test
    void municipalityAndZoneUseCasesDelegateToTheService() {
        var page = new MunicipalityPage(List.of(), 3, 25, 0);
        var municipality = new MunicipalityResponse("01001", "Alegría-Dulantzi", "01", true, null, false, null, false);
        var zones = List.of(new LogisticZoneResponse(1, "Andalucía", "14021", null));
        var order = MunicipalityOrder.BY_NAME;
        when(catalog.municipalities("01", "a", 3, 25, order)).thenReturn(page);
        when(catalog.municipality("01001", null)).thenReturn(municipality);
        when(catalog.createMunicipality("01002", "Nuevo", "01")).thenReturn(municipality);
        when(catalog.updateMunicipality("01001", "Renombrado", null, null)).thenReturn(municipality);
        when(catalog.zones()).thenReturn(zones);

        assertThat(new ListMunicipalitiesUseCase(catalog).execute("01", "a", 3, 25, order)).isSameAs(page);
        assertThat(new GetMunicipalityUseCase(catalog).execute("01001", null)).isSameAs(municipality);
        assertThat(new CreateMunicipalityUseCase(catalog).execute("01002", "Nuevo", "01")).isSameAs(municipality);
        assertThat(new UpdateMunicipalityUseCase(catalog).execute("01001", "Renombrado", null, null)).isSameAs(municipality);
        assertThat(new ListZonesUseCase(catalog).execute()).containsExactlyElementsOf(zones);
        // La baja excepcional conserva la confirmación expresa del cliente.
        new DeleteMunicipalityUseCase(catalog).execute("01001", true, null);

        verify(catalog).municipalities("01", "a", 3, 25, order);
        verify(catalog).municipality("01001", null);
        verify(catalog).createMunicipality("01002", "Nuevo", "01");
        verify(catalog).updateMunicipality("01001", "Renombrado", null, null);
        verify(catalog).zones();
        verify(catalog).deleteMunicipality("01001", true, null);
        verifyNoMoreInteractions(catalog);
    }

    /** La transacción que aplica a {@code execute}: la del método si la declara y, si no, la de la clase. */
    private static Transactional transactionOf(Class<?> useCase) {
        Method execute = entryPoint(useCase);
        Transactional transaction = execute.getAnnotation(Transactional.class);
        if (transaction == null) {
            transaction = useCase.getAnnotation(Transactional.class);
        }
        assertThat(transaction).as(useCase.getSimpleName() + " declara su transacción").isNotNull();
        return transaction;
    }

    private static Method entryPoint(Class<?> useCase) {
        List<Method> entryPoints = new ArrayList<>();
        for (Method method : useCase.getDeclaredMethods()) {
            if (!method.isSynthetic() && Modifier.isPublic(method.getModifiers())) {
                entryPoints.add(method);
            }
        }
        assertThat(entryPoints).as(useCase.getSimpleName() + " expone un único punto de entrada").hasSize(1);
        return entryPoints.get(0);
    }

    private static List<Class<?>> allUseCases() {
        List<Class<?>> all = new ArrayList<>(READS);
        all.addAll(CHANGES);
        return all;
    }
}
