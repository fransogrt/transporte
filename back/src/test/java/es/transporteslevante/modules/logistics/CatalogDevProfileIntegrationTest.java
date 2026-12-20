package es.transporteslevante.modules.logistics;

import jakarta.servlet.DispatcherType;
import jakarta.servlet.http.Cookie;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.core.env.Environment;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Perfil de desarrollo {@code dev}: el catálogo territorial se sirve sin
 * autenticación y las escrituras conservan la protección CSRF, con el token en
 * una cookie legible que el cliente devuelve en la cabecera del contrato. Todo
 * lo que no es catálogo sigue exigiendo autenticación.
 */
@SpringBootTest(properties = { CatalogTestDatabase.SECURITY, CatalogTestDatabase.STATEMENT_INSPECTOR,
        CatalogTestDatabase.LOCK_TIMEOUT, "spring.profiles.active=dev" })
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "TERRITORIAL_DB_TEST_URL", matches = "jdbc:mariadb:.*")
@Transactional
class CatalogDevProfileIntegrationTest {

    private static final MediaType JSON = MediaType.APPLICATION_JSON;

    @Autowired
    private MockMvc http;

    @Autowired
    private Environment environment;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        CatalogTestDatabase.database(registry);
    }

    @Test
    void servesTheCatalogAnonymouslyAndPublishesTheCsrfCookie() throws Exception {
        var response = http.perform(get("/api/communities").accept(JSON))
                .andExpect(status().isOk()).andExpect(TerritorialContractTest.matchesResponse())
                .andReturn().getResponse();
        Cookie cookie = response.getCookie("XSRF-TOKEN");
        assertThat(cookie).isNotNull();
        // La cookie es legible por la SPA: sin HttpOnly y disponible para toda la aplicación.
        assertThat(cookie.getValue()).isNotBlank();
        assertThat(cookie.isHttpOnly()).isFalse();
        assertThat(cookie.getPath()).isEqualTo("/");
        http.perform(get("/api/provinces").param("communityCode", "01").accept(JSON))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(8));
        http.perform(get("/api/municipalities").param("provinceCode", "11").accept(JSON))
                .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(0))
                .andExpect(jsonPath("$.items.length()").value(25));
        http.perform(get("/api/logistic-zones").accept(JSON)).andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4));
    }

    @Test
    void rejectsEveryAnonymousWriteWithoutAValidCsrfToken() throws Exception {
        // La protección CSRF sigue activa: sin token, ninguna escritura del catálogo pasa.
        http.perform(post("/api/communities").contentType(JSON).content("{\"code\":\"97\",\"name\":\"De prueba\"}"))
                .andExpect(status().isForbidden());
        http.perform(patch("/api/communities/01").contentType(JSON).content("{\"name\":\"De prueba\"}"))
                .andExpect(status().isForbidden());
        http.perform(delete("/api/communities/97")).andExpect(status().isForbidden());
        http.perform(delete("/api/municipalities/01001").param("allowLastCapital", "true"))
                .andExpect(status().isForbidden());
        // Un token que no corresponde con la cookie también se rechaza.
        http.perform(post("/api/communities").cookie(new Cookie("XSRF-TOKEN", "uno"))
                .header("X-CSRF-TOKEN", "otro").contentType(JSON).content("{\"code\":\"97\",\"name\":\"De prueba\"}"))
                .andExpect(status().isForbidden());
        http.perform(get("/api/communities/97").accept(JSON)).andExpect(status().isNotFound());
    }

    @Test
    void acceptsTheCookieTokenInTheContractHeader() throws Exception {
        Cookie token = csrfCookie();

        // Alta, edición y baja anónimas con la cookie y la cabecera que documenta el contrato.
        http.perform(escritura(post("/api/communities"), token).contentType(JSON)
                .content("{\"code\":\"97\",\"name\":\"Anónima\"}"))
                .andExpect(status().isCreated()).andExpect(TerritorialContractTest.matchesResponse());
        http.perform(escritura(patch("/api/communities/97"), token).contentType(JSON)
                .content("{\"name\":\"Renombrada\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Renombrada"));
        http.perform(escritura(delete("/api/communities/97"), token)).andExpect(status().isNoContent());
        http.perform(get("/api/communities/97").accept(JSON)).andExpect(status().isNotFound());
    }

    @Test
    void keepsEverythingOutsideTheCatalogAuthenticated() throws Exception {
        http.perform(get("/api/fuera-del-catalogo").accept(JSON)).andExpect(status().isUnauthorized());
        http.perform(get("/api/fuera-del-catalogo")
                .with(httpBasic("user", CatalogTestDatabase.PASSWORD)).accept(JSON)).andExpect(status().isNotFound());
    }

    @Test
    void keepsTheErrorsOfTheContainerOutOfTheLoginChallenge() throws Exception {
        // Un CSRF rechazado o un método no permitido llegan como sendError del contenedor, que
        // los reenvía a /error con tipo de despacho ERROR. Ese reenvío debe pasar sin
        // autenticación: si no, el 403 del contrato se convierte en un 401 con reto Basic.
        http.perform(get("/error").with(despachoDeError())).andExpect(status().is5xxServerError());
        // Pedida directamente, la página de error no forma parte del catálogo anónimo.
        http.perform(get("/error")).andExpect(status().isUnauthorized());
    }

    @Test
    void listensOnlyOnTheLocalMachine() {
        assertThat(environment.getProperty("server.address")).isEqualTo("127.0.0.1");
    }

    private Cookie csrfCookie() throws Exception {
        Cookie cookie = http.perform(get("/api/communities").accept(JSON)).andExpect(status().isOk())
                .andReturn().getResponse().getCookie("XSRF-TOKEN");
        assertThat(cookie).isNotNull();
        return cookie;
    }

    private static MockHttpServletRequestBuilder escritura(MockHttpServletRequestBuilder request, Cookie token) {
        return request.cookie(token).header("X-CSRF-TOKEN", token.getValue());
    }

    /** La petición tal como la reenvía el contenedor a la página de error. */
    private static RequestPostProcessor despachoDeError() {
        return request -> {
            request.setDispatcherType(DispatcherType.ERROR);
            return request;
        };
    }
}
