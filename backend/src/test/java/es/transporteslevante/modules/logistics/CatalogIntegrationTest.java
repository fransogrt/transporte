package es.transporteslevante.modules.logistics;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "spring.security.user.password=test-catalog")
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "TERRITORIAL_DB_TEST_URL", matches = "jdbc:mariadb:.*")
@Transactional
class CatalogIntegrationTest {

    @Autowired
    private MockMvc http;

    @Autowired
    private JdbcClient jdbc;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", () -> System.getenv("TERRITORIAL_DB_TEST_URL"));
        registry.add("spring.datasource.username", () -> System.getenv().getOrDefault("TERRITORIAL_DB_TEST_USER", "root"));
        registry.add("spring.datasource.password", () -> System.getenv().getOrDefault("TERRITORIAL_DB_TEST_PASSWORD", ""));
    }

    @Test
    void migratesThePeninsularCatalogWithCapitalsAndZoneCenters() throws Exception {
        perform(get("/api/communities"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(15));
        perform(get("/api/provinces"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(47));
        perform(get("/api/municipalities"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(7975))
                .andExpect(jsonPath("$.items[0].code").value("01001"));
        perform(get("/api/logistic-zones"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(4))
                .andExpect(jsonPath("$[0].centerCode").value("14021"))
                .andExpect(jsonPath("$[1].centerCode").value("46250"))
                .andExpect(jsonPath("$[2].centerCode").value("01059"))
                .andExpect(jsonPath("$[3].centerCode").value("28079"));
        perform(get("/api/provinces/03"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value("03014"))
                .andExpect(jsonPath("$.zoneCenterCode").value("46250"));
        assertThat(jdbc.sql("SELECT COUNT(*) FROM provinces WHERE capital_code IS NULL OR zone_id IS NULL")
                .query(Long.class).single()).isZero();
        assertThat(jdbc.sql("SELECT COUNT(*) FROM provinces WHERE code IN ('07', '35', '38', '51', '52')")
                .query(Long.class).single()).isZero();
        assertThat(jdbc.sql("""
                SELECT COUNT(*) FROM municipalities
                WHERE province_code IN ('07', '35', '38', '51', '52')
                """).query(Long.class).single()).isZero();
    }

    @Test
    void filtersAndPaginatesInStableCodeOrder() throws Exception {
        perform(get("/api/provinces").param("communityCode", "10"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(3))
                .andExpect(jsonPath("$[0].code").value("03"));
        perform(get("/api/municipalities").param("provinceCode", "01").param("page", "1").param("size", "1"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.page").value(1))
                .andExpect(jsonPath("$.size").value(1)).andExpect(jsonPath("$.items[0].code").value("01002"));
        perform(get("/api/municipalities").param("provinceCode", "01").param("search", "01059"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].name").value("Vitoria-Gasteiz"));
        perform(get("/api/municipalities").param("provinceCode", "01").param("search", "gasteiz"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items[0].code").value("01059"));
        perform(get("/api/municipalities").param("provinceCode", "03").param("search", "01059"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        invalid(get("/api/municipalities").param("size", "101"));
        invalid(get("/api/municipalities").param("page", "uno"));
        invalid(get("/api/provinces").param("communityCode", "1"));
    }

    @Test
    void createsChangesReadsAndDeletesAllThreeCatalogLevels() throws Exception {
        json(post("/api/communities"), """
                {"code":"98","name":"Comunidad de prueba"}
                """).andExpect(status().isCreated()).andExpect(header().string("Location", endsWith("/api/communities/98")));
        json(patch("/api/communities/98"), """
                {"name":"Comunidad editada"}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Comunidad editada"));
        perform(get("/api/communities/98"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.code").value("98"));

        json(post("/api/provinces"), """
                {"code":"98","name":"Provincia de prueba","communityCode":"98","zoneId":1}
                """).andExpect(status().isCreated()).andExpect(jsonPath("$.capitalCode").value(nullValue()));
        json(post("/api/municipalities"), """
                {"code":"98001","name":"Municipio de prueba","provinceCode":"98"}
                """).andExpect(status().isCreated()).andExpect(header().string("Location", endsWith("/api/municipalities/98001")));
        json(patch("/api/municipalities/98001"), """
                {"name":"Municipio editado"}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Municipio editado"));
        perform(get("/api/municipalities/98001"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.provinceCode").value("98"));

        json(patch("/api/provinces/98"), """
                {"name":"Provincia editada","communityCode":"01","zoneId":2,"capitalCode":"98001"}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value("98001"))
                .andExpect(jsonPath("$.zoneCenterCode").value("46250"));
        json(patch("/api/provinces/98"), """
                {"name":"Provincia renombrada"}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value("98001"))
                .andExpect(jsonPath("$.communityCode").value("01"));
        json(patch("/api/provinces/98"), """
                {"capitalCode":null}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value(nullValue()));
        perform(delete("/api/municipalities/98001").with(csrf())).andExpect(status().isNoContent());
        perform(delete("/api/provinces/98").with(csrf())).andExpect(status().isNoContent());
        perform(delete("/api/communities/98").with(csrf())).andExpect(status().isNoContent());
        perform(get("/api/communities/98")).andExpect(status().isNotFound());
        perform(get("/api/provinces/98")).andExpect(status().isNotFound());
        perform(get("/api/municipalities/98001")).andExpect(status().isNotFound());
    }

    @Test
    void rejectsInvalidChangesAndExcludedTerritories() throws Exception {
        perform(get("/api/provinces/07")).andExpect(status().isNotFound());
        perform(get("/api/municipalities").param("provinceCode", "07"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        invalid(json(patch("/api/provinces/98"), """
                {"zoneId":0}
                """));
        invalid(json(patch("/api/municipalities/98001"), """
                {"name":" "}
                """));
        invalid(json(post("/api/communities"), "{\"code\":\"04\",\"name\":\"Illes Balears\"}"));
        invalid(json(post("/api/provinces"), "{\"code\":\"35\",\"name\":\"Las Palmas\",\"communityCode\":\"01\",\"zoneId\":1}"));
        invalid(json(post("/api/municipalities"), "{\"code\":\"51001\",\"name\":\"Ceuta\",\"provinceCode\":\"51\"}"));
        invalid(json(post("/api/communities"), "{\"code\":1,\"name\":\"Andalucía\"}"));
        invalid(json(post("/api/provinces"), "{\"code\":\"98\",\"name\":\"Prueba\",\"communityCode\":\"01\",\"zoneId\":1,\"capitalCode\":\"01059\"}"));
        invalid(json(patch("/api/communities/01"), "{\"code\":\"02\"}"));
        invalid(json(patch("/api/provinces/01"), "{\"code\":\"02\"}"));
        invalid(json(patch("/api/municipalities/01001"), "{\"provinceCode\":\"02\"}"));
        invalid(json(patch("/api/provinces/01"), "{\"capitalCode\":\"03014\"}"));
        invalid(json(patch("/api/provinces/01"), "{\"zoneId\":99}"));
        invalid(json(post("/api/municipalities"), "{\"code\":\"98001\",\"provinceCode\":\"01\",\"name\":\"Prueba\"}"));
    }

    @Test
    void reportsConflictsForDuplicatesAndReferencedRecords() throws Exception {
        json(post("/api/communities"), "{\"code\":\"01\",\"name\":\"Duplicada\"}")
                .andExpect(status().isConflict()).andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
        perform(delete("/api/communities/01").with(csrf())).andExpect(status().isConflict());
        perform(delete("/api/provinces/01").with(csrf())).andExpect(status().isConflict());
        perform(delete("/api/municipalities/03014").with(csrf())).andExpect(status().isConflict());
        json(patch("/api/provinces/14"), "{\"capitalCode\":null}").andExpect(status().isOk());
        perform(delete("/api/municipalities/14021").with(csrf())).andExpect(status().isConflict());
    }

    @Test
    void keepsTheDefaultSecurityBehavior() throws Exception {
        http.perform(get("/api/communities").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized());
        perform(patch("/api/communities/01").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"Nombre de prueba"}
                        """))
                .andExpect(status().isForbidden());
    }

    @Test
    void databaseAlsoRejectsACapitalFromAnotherProvince() {
        assertThatThrownBy(() -> jdbc.sql("UPDATE provinces SET capital_code = '03014' WHERE code = '01'").update())
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    private ResultActions perform(MockHttpServletRequestBuilder request) throws Exception {
        return http.perform(request.with(httpBasic("user", "test-catalog")));
    }

    private ResultActions json(MockHttpServletRequestBuilder request, String body) throws Exception {
        return perform(request.with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    private void invalid(MockHttpServletRequestBuilder request) throws Exception {
        invalid(perform(request));
    }

    private void invalid(ResultActions result) throws Exception {
        result.andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400));
    }
}
