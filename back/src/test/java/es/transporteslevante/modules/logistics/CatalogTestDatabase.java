package es.transporteslevante.modules.logistics;

import org.springframework.test.context.DynamicPropertyRegistry;

/**
 * Configuración común de las pruebas de integración del catálogo: las clases la
 * usan sin cambios. Requiere una MariaDB desechable indicada en
 * {@code TERRITORIAL_DB_TEST_URL}. Aunque la configuración coincida, Spring crea
 * un contexto por clase porque cada una declara su propio método
 * {@code @DynamicPropertySource}.
 */
final class CatalogTestDatabase {

    static final String PASSWORD = "test-catalog";

    static final String SECURITY = "spring.security.user.password=" + PASSWORD;

    /** Registra el colector con el que las pruebas cuentan las sentencias SQL. */
    static final String STATEMENT_INSPECTOR = "spring.jpa.properties.hibernate.session_factory.statement_inspector="
            + "es.transporteslevante.modules.logistics.SqlCollector";

    /** Acorta la espera de bloqueo para que la prueba de contención no tarde los 50 segundos del servidor. */
    static final String LOCK_TIMEOUT = "spring.datasource.hikari.connection-init-sql=SET SESSION innodb_lock_wait_timeout=2";

    private CatalogTestDatabase() {
    }

    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("TERRITORIAL_DB_TEST_URL"));
        registry.add("spring.datasource.username", () -> System.getenv().getOrDefault("TERRITORIAL_DB_TEST_USER", "root"));
        registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("TERRITORIAL_DB_TEST_PASSWORD", ""));
    }
}
