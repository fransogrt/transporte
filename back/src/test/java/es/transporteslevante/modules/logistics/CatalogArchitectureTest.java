package es.transporteslevante.modules.logistics;

import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.INTERFACES;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.assignableTo;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import jakarta.persistence.Entity;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;

import es.transporteslevante.modules.logistics.internal.domain.service.impl.CatalogServiceImpl;

/**
 * Reglas de capas del catálogo territorial (ADR-08 y ADR-09 de la wiki): el
 * controlador depende de la interfaz del servicio, dentro del dominio solo la
 * implementación accede a los adaptadores, los modelos de negocio no dependen de
 * JPA, las entidades no salen de la persistencia y las consultas viven en los
 * DAO, que es el único lugar con acceso a JPA dentro de la persistencia.
 * Comprueba las clases de main sin arrancar Spring ni base de datos; las clases
 * de prueba quedan fuera de la importación.
 */
class CatalogArchitectureTest {

    private static final String BASE_PACKAGE = "es.transporteslevante.modules.logistics.internal";

    /** Las clases de main de toda la aplicación, infrastructure incluida. */
    private static final JavaClasses MAIN_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("es.transporteslevante");

    private static final ArchRule CONTROLLER_ONLY_KNOWS_THE_SERVICE_INTERFACE = noClasses()
            .that().resideInAPackage(BASE_PACKAGE + ".controller..")
            .should().dependOnClassesThat(resideInAPackage(BASE_PACKAGE + ".domain.service..").and(not(INTERFACES)))
            .because("el controlador debe consumir CatalogService, no su implementación");

    private static final ArchRule ONLY_THE_SERVICE_IMPLEMENTATION_REACHES_THE_ADAPTERS = noClasses()
            .that().resideInAPackage(BASE_PACKAGE + ".domain..").and().doNotBelongToAnyOf(CatalogServiceImpl.class)
            .should().dependOnClassesThat(
                    resideInAnyPackage(BASE_PACKAGE + ".persistence..", BASE_PACKAGE + ".controller.."))
            .because("las interfaces, modelos, excepciones y DTO del dominio no dependen de los adaptadores");

    private static final ArchRule BUSINESS_MODELS_DO_NOT_DEPEND_ON_JPA = noClasses()
            .that().resideInAnyPackage(BASE_PACKAGE + ".domain..", BASE_PACKAGE + ".controller..")
            .should().dependOnClassesThat().resideInAnyPackage("jakarta.persistence..", "org.hibernate..",
                    "org.springframework.data..")
            .because("los modelos de negocio y el controlador no dependen de JPA ni de Hibernate (ADR-08)");

    private static final ArchRule ENTITIES_STAY_INSIDE_PERSISTENCE = noClasses()
            .that().resideOutsideOfPackage(BASE_PACKAGE + ".persistence..")
            .should().dependOnClassesThat().areAnnotatedWith(Entity.class)
            .because("las entidades JPA no se exponen fuera de la persistencia (ADR-08)");

    /**
     * Apunta al paquete exacto del repositorio, sin sus subpaquetes: las
     * entidades de {@code repository/entity/} sí llevan anotaciones de JPA.
     */
    private static final ArchRule THE_REPOSITORY_DOES_NOT_DEPEND_ON_JPA = noClasses()
            .that().resideInAPackage(BASE_PACKAGE + ".persistence.repository")
            .should().dependOnClassesThat().resideInAnyPackage("jakarta.persistence..", "org.hibernate..")
            .because("las consultas y el acceso a JPA viven en los DAO, que el repositorio llama (ADR-08)");

    private static final ArchRule ONLY_THE_DAOS_USE_THE_ENTITY_MANAGER = noClasses()
            .that().resideOutsideOfPackage(BASE_PACKAGE + ".persistence.dao..")
            .should().dependOnClassesThat(assignableTo(EntityManager.class).or(resideInAnyPackage("org.hibernate..")))
            .because("solo los DAO hablan con la base a través de JPA o de Hibernate (ADR-08)");

    @Test
    void controllerOnlyKnowsTheServiceInterface() {
        CONTROLLER_ONLY_KNOWS_THE_SERVICE_INTERFACE.check(MAIN_CLASSES);
    }

    @Test
    void onlyTheServiceImplementationReachesTheAdapters() {
        ONLY_THE_SERVICE_IMPLEMENTATION_REACHES_THE_ADAPTERS.check(MAIN_CLASSES);
    }

    @Test
    void businessModelsDoNotDependOnJpa() {
        BUSINESS_MODELS_DO_NOT_DEPEND_ON_JPA.check(MAIN_CLASSES);
    }

    @Test
    void entitiesStayInsidePersistence() {
        ENTITIES_STAY_INSIDE_PERSISTENCE.check(MAIN_CLASSES);
    }

    @Test
    void theRepositoryDoesNotDependOnJpa() {
        THE_REPOSITORY_DOES_NOT_DEPEND_ON_JPA.check(MAIN_CLASSES);
    }

    @Test
    void onlyTheDaosUseTheEntityManager() {
        ONLY_THE_DAOS_USE_THE_ENTITY_MANAGER.check(MAIN_CLASSES);
    }
}
