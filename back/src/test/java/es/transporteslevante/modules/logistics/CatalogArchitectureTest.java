package es.transporteslevante.modules.logistics;

import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.INTERFACES;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import org.junit.jupiter.api.Test;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;

import es.transporteslevante.modules.logistics.internal.domain.service.impl.CatalogServiceImpl;

/**
 * Reglas de capas del catálogo territorial (ADR-09 de la wiki): el controlador
 * depende de la interfaz del servicio y, dentro del dominio, solo la
 * implementación accede a los adaptadores. Comprueba las clases de main sin
 * arrancar Spring ni base de datos; las clases de prueba quedan fuera de la
 * importación.
 */
class CatalogArchitectureTest {

    private static final String BASE_PACKAGE = "es.transporteslevante.modules.logistics.internal";

    private static final JavaClasses MAIN_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages(BASE_PACKAGE);

    private static final ArchRule CONTROLLER_ONLY_KNOWS_THE_SERVICE_INTERFACE = noClasses()
            .that().resideInAPackage(BASE_PACKAGE + ".controller..")
            .should().dependOnClassesThat(resideInAPackage(BASE_PACKAGE + ".domain.service..").and(not(INTERFACES)))
            .because("el controlador debe consumir CatalogService, no su implementación");

    private static final ArchRule ONLY_THE_SERVICE_IMPLEMENTATION_REACHES_THE_ADAPTERS = noClasses()
            .that().resideInAPackage(BASE_PACKAGE + ".domain..").and().doNotBelongToAnyOf(CatalogServiceImpl.class)
            .should().dependOnClassesThat(
                    resideInAnyPackage(BASE_PACKAGE + ".persistence..", BASE_PACKAGE + ".controller.."))
            .because("las interfaces, modelos, excepciones y DTO del dominio no dependen de los adaptadores");

    @Test
    void controllerOnlyKnowsTheServiceInterface() {
        CONTROLLER_ONLY_KNOWS_THE_SERVICE_INTERFACE.check(MAIN_CLASSES);
    }

    @Test
    void onlyTheServiceImplementationReachesTheAdapters() {
        ONLY_THE_SERVICE_IMPLEMENTATION_REACHES_THE_ADAPTERS.check(MAIN_CLASSES);
    }
}
