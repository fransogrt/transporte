package es.transporteslevante.modules.logistics;

import static com.tngtech.archunit.base.DescribedPredicate.not;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.INTERFACES;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.assignableTo;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAPackage;
import static com.tngtech.archunit.core.domain.JavaClass.Predicates.resideInAnyPackage;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noMethods;

import jakarta.persistence.Entity;
import jakarta.persistence.EntityManager;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.annotation.Transactional;

import com.tngtech.archunit.core.domain.JavaClasses;
import com.tngtech.archunit.core.importer.ClassFileImporter;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.lang.ArchRule;

import es.transporteslevante.modules.logistics.internal.application.usecase.ListZonesUseCase;
import es.transporteslevante.modules.logistics.internal.domain.service.impl.CatalogServiceImpl;

/**
 * Reglas de capas del catálogo territorial (ADR-08 y ADR-09 de la wiki): el
 * controlador solo conoce los casos de uso, los casos de uso solo la interfaz
 * del servicio, dentro del dominio solo la implementación accede a los
 * adaptadores, los modelos de negocio no dependen de JPA, las entidades no
 * salen de la persistencia, las consultas viven en los DAO —el único lugar con
 * acceso a JPA dentro de la persistencia— y las transacciones se declaran en
 * los casos de uso y en ninguna otra clase de la aplicación.
 * Comprueba las clases de main sin arrancar Spring ni base de datos; las clases
 * de prueba quedan fuera de la importación.
 */
class CatalogArchitectureTest {

    private static final String BASE_PACKAGE = "es.transporteslevante.modules.logistics.internal";

    /**
     * Paquete de los casos de uso, tomado de una clase conocida. Si el paquete
     * se mueve, las reglas lo siguen. Escrito a mano, un nombre que no
     * coincidiera con ninguna clase dejaría sin nada que comprobar a las reglas
     * que lo seleccionan con {@code resideInAPackage}, y ArchUnit las daría por
     * buenas; en las que lo combinan con otros paquetes, como la de JPA, los
     * casos de uso saldrían de su alcance sin ningún fallo.
     */
    private static final String USE_CASES = ListZonesUseCase.class.getPackageName() + "..";

    /** Las clases de main de toda la aplicación, infrastructure incluida. */
    private static final JavaClasses MAIN_CLASSES = new ClassFileImporter()
            .withImportOption(ImportOption.Predefined.DO_NOT_INCLUDE_TESTS)
            .importPackages("es.transporteslevante");

    private static final ArchRule THE_CONTROLLER_ONLY_KNOWS_THE_USE_CASES = noClasses()
            .that().resideInAPackage(BASE_PACKAGE + ".controller..")
            .should().dependOnClassesThat(resideInAnyPackage(BASE_PACKAGE + ".domain.service..",
                    BASE_PACKAGE + ".persistence.."))
            .because("el controlador consume casos de uso: no llega al servicio ni a la persistencia (ADR-09)");

    private static final ArchRule USE_CASES_ONLY_KNOW_THE_SERVICE_INTERFACE = noClasses()
            .that().resideInAPackage(USE_CASES)
            .should().dependOnClassesThat(resideInAnyPackage(BASE_PACKAGE + ".persistence..",
                            BASE_PACKAGE + ".controller..")
                    .or(resideInAPackage(BASE_PACKAGE + ".domain.service..").and(not(INTERFACES))))
            .because("los casos de uso llaman a la interfaz CatalogService, no a su implementación ni a la persistencia"
                    + " (ADR-09)");

    private static final ArchRule ONLY_THE_SERVICE_IMPLEMENTATION_REACHES_THE_ADAPTERS = noClasses()
            .that().resideInAPackage(BASE_PACKAGE + ".domain..").and().doNotBelongToAnyOf(CatalogServiceImpl.class)
            .should().dependOnClassesThat(
                    resideInAnyPackage(BASE_PACKAGE + ".persistence..", BASE_PACKAGE + ".controller.."))
            .because("las interfaces, modelos, excepciones y DTO del dominio no dependen de los adaptadores");

    private static final ArchRule BUSINESS_MODELS_DO_NOT_DEPEND_ON_JPA = noClasses()
            .that().resideInAnyPackage(BASE_PACKAGE + ".domain..", BASE_PACKAGE + ".controller..",
                    USE_CASES)
            .should().dependOnClassesThat().resideInAnyPackage("jakarta.persistence..", "org.hibernate..",
                    "org.springframework.data..")
            .because("los modelos de negocio, los casos de uso y el controlador no dependen de JPA ni de Hibernate"
                    + " (ADR-08)");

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

    private static final String TRANSACTIONS_BELONG_TO_THE_USE_CASES =
            "las transacciones se declaran en los casos de uso y en ninguna otra clase de la aplicación (ADR-09)";

    private static final ArchRule NO_TRANSACTIONAL_CLASS_OUTSIDE_THE_USE_CASES = noClasses()
            .that().resideOutsideOfPackage(USE_CASES)
            .should().beAnnotatedWith(Transactional.class)
            .because(TRANSACTIONS_BELONG_TO_THE_USE_CASES);

    private static final ArchRule NO_TRANSACTIONAL_METHOD_OUTSIDE_THE_USE_CASES = noMethods()
            .that().areDeclaredInClassesThat().resideOutsideOfPackage(USE_CASES)
            .should().beAnnotatedWith(Transactional.class)
            .because(TRANSACTIONS_BELONG_TO_THE_USE_CASES);

    private static final ArchRule EVERY_USE_CASE_DELIMITS_ITS_TRANSACTION = classes()
            .that().resideInAPackage(USE_CASES)
            .should().beAnnotatedWith(Transactional.class)
            .because("cada caso de uso delimita la transacción de su operación (ADR-09)");

    @Test
    void theControllerOnlyKnowsTheUseCases() {
        THE_CONTROLLER_ONLY_KNOWS_THE_USE_CASES.check(MAIN_CLASSES);
    }

    @Test
    void useCasesOnlyKnowTheServiceInterface() {
        USE_CASES_ONLY_KNOW_THE_SERVICE_INTERFACE.check(MAIN_CLASSES);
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

    @Test
    void noTransactionIsDeclaredOutsideTheUseCases() {
        NO_TRANSACTIONAL_CLASS_OUTSIDE_THE_USE_CASES.check(MAIN_CLASSES);
        NO_TRANSACTIONAL_METHOD_OUTSIDE_THE_USE_CASES.check(MAIN_CLASSES);
    }

    @Test
    void everyUseCaseDelimitsItsTransaction() {
        EVERY_USE_CASE_DELIMITS_ITS_TRANSACTION.check(MAIN_CLASSES);
    }
}
