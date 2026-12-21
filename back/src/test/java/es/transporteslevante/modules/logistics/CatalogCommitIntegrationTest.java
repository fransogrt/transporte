package es.transporteslevante.modules.logistics;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.persistence.repository.CatalogRepository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Catálogo sobre MariaDB sin transacción de prueba: cada petición confirma o
 * deshace su propia transacción, como en producción. Comprueba el camino real de
 * commit, la liberación de los bloqueos, los conflictos que surgen entre
 * peticiones y la transaccionalidad de la baja excepcional de la última capital.
 */
@SpringBootTest(properties = { CatalogTestDatabase.SECURITY, CatalogTestDatabase.STATEMENT_INSPECTOR,
        CatalogTestDatabase.LOCK_TIMEOUT })
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "TERRITORIAL_DB_TEST_URL", matches = "jdbc:mariadb:.*")
class CatalogCommitIntegrationTest {

    private static final String COMUNIDAD = "96";
    private static final String PROVINCIA = "96";
    private static final String MUNICIPIO = "96001";
    private static final String CAPITAL = "96002";

    @Autowired
    private MockMvc http;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private CatalogRepository repository;

    @Autowired
    private PlatformTransactionManager transactions;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        CatalogTestDatabase.database(registry);
    }

    /** Sin transacción envolvente hay que retirar a mano lo que cada prueba confirma. */
    @BeforeEach
    @AfterEach
    void removeTestCatalog() {
        // Una capital asignada no se puede retirar por la API y protege a su municipio de la baja.
        jdbc.sql("UPDATE provinces SET capital_id = NULL WHERE code = :code").param("code", PROVINCIA).update();
        jdbc.sql("DELETE FROM municipalities WHERE code LIKE '96%'").update();
        jdbc.sql("DELETE FROM provinces WHERE code = :code").param("code", PROVINCIA).update();
        jdbc.sql("DELETE FROM autonomous_communities WHERE code = :code").param("code", COMUNIDAD).update();
    }

    @Test
    void commitsEachWriteAndReleasesItsLock() throws Exception {
        CatalogRequests.json(http, post("/api/communities"),
                "{\"code\":\"96\",\"name\":\"Comunidad de prueba\"}").andExpect(status().isCreated());
        CatalogRequests.json(http, patch("/api/communities/96"), "{\"name\":\"Comunidad editada\"}")
                .andExpect(status().isOk());
        createProvince();

        CatalogRequests.json(http, post("/api/municipalities"),
                "{\"code\":\"96001\",\"name\":\"Municipio de prueba\",\"provinceCode\":\"96\"}")
                .andExpect(status().isCreated());
        CatalogRequests.json(http, post("/api/municipalities"),
                "{\"code\":\"96002\",\"name\":\"Capital de prueba\",\"provinceCode\":\"96\"}")
                .andExpect(status().isCreated());
        CatalogRequests.json(http, patch("/api/provinces/96"), "{\"capitalCode\":\"96002\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value("96002"));
        // Dos ediciones seguidas de la misma fila: el bloqueo termina con cada petición.
        CatalogRequests.json(http, patch("/api/provinces/96"), "{\"name\":\"Provincia editada\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value("96002"))
                .andExpect(jsonPath("$.communityCode").value("96"))
                .andExpect(jsonPath("$.zoneCenterCode").value("46250"));
        CatalogRequests.json(http, patch("/api/municipalities/96001"), "{\"name\":\"Municipio editado\"}")
                .andExpect(status().isOk());

        CatalogRequests.perform(http, get("/api/communities/96")).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Comunidad editada"));
        CatalogRequests.perform(http, get("/api/provinces/96")).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Provincia editada"));
        CatalogRequests.perform(http, get("/api/municipalities/96001")).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Municipio editado"));

        CatalogRequests.conflict(CatalogRequests.perform(http, delete("/api/communities/96").with(csrf())),
                "La operación entra en conflicto con referencias existentes.");
        CatalogRequests.conflict(CatalogRequests.perform(http, delete("/api/provinces/96").with(csrf())),
                "La operación entra en conflicto con referencias existentes.");
        CatalogRequests.conflict(CatalogRequests.perform(http, delete("/api/municipalities/96002").with(csrf())),
                "La operación entra en conflicto con referencias existentes.");

        // Una capital asignada se sustituye, no se retira. Liberada, la antigua capital se elimina
        // de forma ordinaria; la nueva, que ya es la última capital, exige la confirmación expresa.
        CatalogRequests.json(http, patch("/api/provinces/96"), "{\"capitalCode\":\"96001\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value("96001"))
                .andExpect(jsonPath("$.capitalName").value("Municipio editado"));
        CatalogRequests.perform(http, delete("/api/municipalities/96002").with(csrf()))
                .andExpect(status().isNoContent());
        CatalogRequests.perform(http, get("/api/municipalities/96001")).andExpect(status().isOk())
                .andExpect(jsonPath("$.lastCapital").value(true));
        CatalogRequests.perform(http, delete("/api/municipalities/96001").param("allowLastCapital", "true")
                .with(csrf())).andExpect(status().isNoContent());
        CatalogRequests.perform(http, get("/api/provinces/96")).andExpect(status().isOk())
                .andExpect(jsonPath("$.capitalCode").value(nullValue()))
                .andExpect(jsonPath("$.childCount").value(0));
        CatalogRequests.perform(http, delete("/api/provinces/96").with(csrf())).andExpect(status().isNoContent());
        CatalogRequests.perform(http, delete("/api/communities/96").with(csrf())).andExpect(status().isNoContent());

        CatalogRequests.perform(http, get("/api/communities/96")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("El código solicitado no existe."));
        CatalogRequests.perform(http, get("/api/provinces/96")).andExpect(status().isNotFound());
    }

    @Test
    void reportsDuplicateCodesWithoutTouchingTheCatalog() throws Exception {
        CatalogRequests.conflict(CatalogRequests.json(http, post("/api/communities"),
                "{\"code\":\"01\",\"name\":\"Duplicada\"}"), "El código indicado ya existe.");
        CatalogRequests.conflict(CatalogRequests.json(http, post("/api/provinces"),
                "{\"code\":\"01\",\"name\":\"Duplicada\",\"communityCode\":\"01\",\"zoneId\":1}"),
                "El código indicado ya existe.");
        CatalogRequests.conflict(CatalogRequests.json(http, post("/api/municipalities"),
                "{\"code\":\"01001\",\"name\":\"Duplicado\",\"provinceCode\":\"01\"}"), "El código indicado ya existe.");

        assertThat(jdbc.sql("SELECT name FROM autonomous_communities WHERE code = '01'")
                .query(String.class).single()).isEqualTo("Andalucía");
        // Un alta fallida se deshace por completo: la siguiente petición empieza limpia.
        CatalogRequests.json(http, post("/api/communities"), "{\"code\":\"96\",\"name\":\"Comunidad de prueba\"}")
                .andExpect(status().isCreated());
    }

    @Test
    void reportsAnEditBlockedByAnotherTransactionAsAConflict() throws Exception {
        createCommunity();
        createProvince();
        var locked = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var holder = new Thread(() -> new TransactionTemplate(transactions).executeWithoutResult(status -> {
            repository.lockProvince(new ProvinceCode(PROVINCIA));
            locked.countDown();
            await(release);
        }));
        holder.start();
        assertThat(locked.await(10, TimeUnit.SECONDS)).isTrue();

        // Otra transacción mantiene la fila bloqueada: la edición espera y renuncia con 409.
        CatalogRequests.conflict(
                CatalogRequests.json(http, patch("/api/provinces/96"), "{\"name\":\"Cambio concurrente\"}"),
                "Otro cambio concurrente impidió completar la operación.");

        release.countDown();
        holder.join(10_000);

        CatalogRequests.perform(http, get("/api/provinces/96")).andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Provincia de prueba"));
    }

    @Test
    void deletesTheLastCapitalOnlyWithTheExplicitConfirmation() throws Exception {
        createLastCapital();

        // La capital asignada no se retira desde la edición.
        CatalogRequests.json(http, patch("/api/provinces/96"), "{\"capitalCode\":null}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.detail").value(
                        "Una capital asignada no se retira: sustitúyela por otro municipio de la provincia."));
        CatalogRequests.perform(http, get("/api/municipalities/96001")).andExpect(status().isOk())
                .andExpect(jsonPath("$.canDelete").value(false))
                .andExpect(jsonPath("$.lastCapital").value(true));
        // Sin la confirmación, la capital sigue protegida por la clave ajena.
        CatalogRequests.conflict(CatalogRequests.perform(http, delete("/api/municipalities/96001").with(csrf())),
                "La operación entra en conflicto con referencias existentes.");
        assertThat(capital()).isEqualTo(MUNICIPIO);

        // Con la confirmación expresa, una sola transacción retira la capital y elimina el municipio.
        CatalogRequests.perform(http, delete("/api/municipalities/96001").param("allowLastCapital", "true")
                .with(csrf())).andExpect(status().isNoContent());
        assertThat(capital()).isNull();
        CatalogRequests.perform(http, get("/api/provinces/96")).andExpect(status().isOk())
                .andExpect(jsonPath("$.capitalCode").value(nullValue()))
                .andExpect(jsonPath("$.childCount").value(0))
                .andExpect(jsonPath("$.canDelete").value(true));
        CatalogRequests.perform(http, get("/api/municipalities/96001")).andExpect(status().isNotFound());
    }

    @Test
    void locksTheProvinceAndTheMunicipalityBeforeRetiringTheLastCapital() throws Exception {
        createLastCapital();

        List<String> statements = SqlCollector.record(() -> {
            try {
                CatalogRequests.perform(http,
                        delete("/api/municipalities/96001").param("allowLastCapital", "true").with(csrf()));
            } catch (Exception exception) {
                throw new IllegalStateException(exception);
            }
        });

        // Cada petición abre su transacción: la provincia y el municipio se bloquean con
        // SELECT … FOR UPDATE, en ese orden y sin arrastrar asociaciones; los hechos se leen en
        // una sola sentencia agregada y la capital se retira antes de la baja.
        assertThat(statements).hasSize(6);
        assertThat(statements.get(0)).contains("from provinces").contains("for update").doesNotContain("join");
        assertThat(statements.get(2)).contains("from municipalities").contains("for update").doesNotContain("join");
        assertThat(statements.get(3)).contains("centro_zona").doesNotContain("for update");
        assertThat(statements.get(4)).startsWith("update provinces");
        assertThat(statements.get(5)).startsWith("delete").contains("from municipalities");
    }

    @Test
    void revertsTheRetiredCapitalWhenTheDeletionFails() throws Exception {
        createLastCapital();
        // Un fallo de la base durante la baja debe deshacer también la retirada de la capital.
        jdbc.sql("""
                CREATE TRIGGER fallo_baja BEFORE DELETE ON municipalities FOR EACH ROW
                IF OLD.code = '96001' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'fallo de prueba'; END IF
                """).update();
        try {
            assertThatThrownBy(() -> CatalogRequests.perform(http,
                    delete("/api/municipalities/96001").param("allowLastCapital", "true").with(csrf())))
                    .hasStackTraceContaining("fallo de prueba");
        } finally {
            jdbc.sql("DROP TRIGGER fallo_baja").update();
        }

        // Ni la capital se retiró ni el municipio se eliminó: la transacción se deshizo entera.
        assertThat(capital()).isEqualTo(MUNICIPIO);
        CatalogRequests.perform(http, get("/api/provinces/96")).andExpect(status().isOk())
                .andExpect(jsonPath("$.capitalCode").value(MUNICIPIO));
        CatalogRequests.perform(http, get("/api/municipalities/96001")).andExpect(status().isOk());
    }

    @Test
    void reportsAnExceptionalDeletionBlockedByAnotherTransactionAsAConflict() throws Exception {
        createLastCapital();
        var locked = new CountDownLatch(1);
        var release = new CountDownLatch(1);
        var holder = new Thread(() -> new TransactionTemplate(transactions).executeWithoutResult(status -> {
            repository.lockProvince(new ProvinceCode(PROVINCIA));
            locked.countDown();
            await(release);
        }));
        holder.start();
        assertThat(locked.await(10, TimeUnit.SECONDS)).isTrue();

        CatalogRequests.conflict(CatalogRequests.perform(http,
                delete("/api/municipalities/96001").param("allowLastCapital", "true").with(csrf())),
                "Otro cambio concurrente impidió completar la operación.");

        release.countDown();
        holder.join(10_000);

        // Nada cambió: la capital sigue asignada y el municipio en su sitio.
        assertThat(capital()).isEqualTo(MUNICIPIO);
        CatalogRequests.perform(http, get("/api/municipalities/96001")).andExpect(status().isOk())
                .andExpect(jsonPath("$.lastCapital").value(true));
    }

    @Test
    void appliesTheOrdinaryRulesWhenTheLastCapitalIsNoLongerTheLast() throws Exception {
        createLastCapital();
        // Entre la lista y la confirmación se añadió otro municipio: la confirmación ya no vale.
        CatalogRequests.json(http, post("/api/municipalities"),
                "{\"code\":\"96002\",\"name\":\"Hermano\",\"provinceCode\":\"96\"}").andExpect(status().isCreated());

        CatalogRequests.conflict(CatalogRequests.perform(http,
                delete("/api/municipalities/96001").param("allowLastCapital", "true").with(csrf())),
                "El municipio no se puede eliminar: es la capital de su provincia.");

        assertThat(capital()).isEqualTo(MUNICIPIO);
        CatalogRequests.perform(http, get("/api/provinces/96")).andExpect(status().isOk())
                .andExpect(jsonPath("$.childCount").value(2));
    }

    private void createCommunity() throws Exception {
        CatalogRequests.json(http, post("/api/communities"),
                "{\"code\":\"96\",\"name\":\"Comunidad de prueba\"}").andExpect(status().isCreated());
    }

    private void createProvince() throws Exception {
        CatalogRequests.json(http, post("/api/provinces"),
                "{\"code\":\"96\",\"name\":\"Provincia de prueba\",\"communityCode\":\"96\",\"zoneId\":2}")
                .andExpect(status().isCreated());
    }

    /** Provincia de prueba con un único municipio, que además es su capital: la última capital. */
    private void createLastCapital() throws Exception {
        createCommunity();
        createProvince();
        CatalogRequests.json(http, post("/api/municipalities"),
                "{\"code\":\"96001\",\"name\":\"Capital de prueba\",\"provinceCode\":\"96\"}")
                .andExpect(status().isCreated());
        CatalogRequests.json(http, patch("/api/provinces/96"), "{\"capitalCode\":\"96001\"}")
                .andExpect(status().isOk());
    }

    private String capital() {
        return jdbc.sql("SELECT (SELECT code FROM municipalities WHERE id = capital_id) FROM provinces WHERE code = :code").param("code", PROVINCIA)
                .query((rs, rowNum) -> rs.getString(1)).list().getFirst();
    }

    private static void await(CountDownLatch latch) {
        try {
            latch.await(10, TimeUnit.SECONDS);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
        }
    }
}
