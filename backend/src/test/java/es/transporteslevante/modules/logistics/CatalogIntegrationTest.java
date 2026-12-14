package es.transporteslevante.modules.logistics;

import java.util.ArrayList;

import com.fasterxml.jackson.databind.ObjectMapper;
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
    void loadsCompleteProvinceListsWithoutDownloadingOtherProvinces() throws Exception {
        var json = new ObjectMapper();
        int largestProvince = jdbc.sql("""
                SELECT MAX(total) FROM (
                    SELECT COUNT(*) AS total FROM municipalities GROUP BY province_code
                ) AS provincial_totals
                """).query(Integer.class).single();
        assertThat(largestProvince).isEqualTo(371);
        for (String province : new String[]{"09", "03", "01"}) {
            var expected = jdbc.sql("""
                    SELECT code FROM municipalities WHERE province_code = :province ORDER BY code
                    """).param("province", province).query(String.class).list();
            var response = perform(get("/api/provinces/{code}/municipalities", province))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsByteArray();
            var items = json.readTree(response);
            assertThat(items.isArray()).isTrue();
            var codes = new ArrayList<String>();
            for (var item : items) {
                assertThat(item.path("provinceCode").asText()).isEqualTo(province);
                codes.add(item.path("code").asText());
            }
            assertThat(codes).containsExactlyElementsOf(expected).doesNotHaveDuplicates();
            perform(get("/api/provinces/{code}/municipalities", province))
                    .andExpect(status().isOk()).andExpect(content().bytes(response));
        }
        perform(get("/api/provinces/09/municipalities"))
                .andExpect(jsonPath("$.length()").value(371));
        // El endpoint paginado de mantenimiento conserva su contrato.
        perform(get("/api/municipalities").param("provinceCode", "09"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(25))
                .andExpect(jsonPath("$.page").value(0)).andExpect(jsonPath("$.size").value(25))
                .andExpect(jsonPath("$.totalElements").value(371));
    }

    @Test
    void distinguishesEmptyProvincesMissingProvincesAndInvalidCodes() throws Exception {
        json(post("/api/provinces"),
                "{\"code\":\"98\",\"name\":\"Sin municipios\",\"communityCode\":\"01\",\"zoneId\":1}")
                .andExpect(status().isCreated());
        perform(get("/api/provinces/98/municipalities"))
                .andExpect(status().isOk()).andExpect(content().json("[]"));
        for (String code : new String[]{"99", "07"}) {
            perform(get("/api/provinces/{code}/municipalities", code))
                    .andExpect(status().isNotFound())
                    .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON));
        }
        for (String code : new String[]{"1", "001", "ab", "-1"}) {
            invalid(get("/api/provinces/{code}/municipalities", code));
        }
        http.perform(get("/api/provinces/09/municipalities").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized()).andExpect(TerritorialContractTest.matchesResponse());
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
        String originalName = jdbc.sql("SELECT name FROM autonomous_communities WHERE code = '01'")
                .query(String.class).single();
        http.perform(get("/api/communities").accept(MediaType.APPLICATION_JSON))
                .andExpect(status().isUnauthorized()).andExpect(TerritorialContractTest.matchesResponse());
        http.perform(patch("/api/communities/01").with(csrf()).accept(MediaType.APPLICATION_JSON)
                .contentType(MediaType.APPLICATION_JSON).content("{\"name\":\"Sin autenticación\"}"))
                .andExpect(status().isUnauthorized()).andExpect(TerritorialContractTest.matchesResponse());
        perform(patch("/api/communities/01").contentType(MediaType.APPLICATION_JSON)
                .content("""
                        {"name":"Nombre de prueba"}
                        """))
                .andExpect(status().isForbidden());
        assertThat(jdbc.sql("SELECT name FROM autonomous_communities WHERE code = '01'")
                .query(String.class).single()).isEqualTo(originalName);
    }

    @Test
    void databaseAlsoRejectsACapitalFromAnotherProvince() {
        assertThatThrownBy(() -> jdbc.sql("UPDATE provinces SET capital_code = '03014' WHERE code = '01'").update())
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void acceptsIntegralZoneNumbersWithoutRoundingFractionsOrOverflow() throws Exception {
        json(post("/api/provinces"), """
                {"code":"98","name":"Prueba","communityCode":"01","zoneId":1.0}
                """).andExpect(status().isCreated()).andExpect(jsonPath("$.zoneId").value(1));
        json(patch("/api/provinces/98"), "{\"zoneId\":2e0}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.zoneId").value(2));
        for (String value : new String[]{"1.5", "1.00000000000000001", "9223372036854775808",
                "9223372036854775807.5", "1e100", "\"1\"", "true", "null", "0", "-1"}) {
            invalid(json(patch("/api/provinces/98"), "{\"zoneId\":" + value + "}"));
        }
        perform(get("/api/provinces/98")).andExpect(jsonPath("$.zoneId").value(2));
    }

    @Test
    void rejectsMissingReferencesAndDuplicateCodes() throws Exception {
        invalid(json(post("/api/provinces"),
                "{\"code\":\"98\",\"name\":\"Prueba\",\"communityCode\":\"98\",\"zoneId\":1}"));
        invalid(json(patch("/api/provinces/01"), "{\"communityCode\":\"98\"}"));
        invalid(json(post("/api/municipalities"),
                "{\"code\":\"98001\",\"name\":\"Prueba\",\"provinceCode\":\"98\"}"));
        invalid(json(patch("/api/provinces/01"), "{\"capitalCode\":\"01999\"}"));
        json(post("/api/provinces"),
                "{\"code\":\"01\",\"name\":\"Duplicada\",\"communityCode\":\"01\",\"zoneId\":1}")
                .andExpect(status().isConflict());
        json(post("/api/municipalities"),
                "{\"code\":\"01001\",\"name\":\"Duplicado\",\"provinceCode\":\"01\"}")
                .andExpect(status().isConflict());
    }

    @Test
    void rejectsMalformedBodiesAndChecksUnicodeAndPaginationLimits() throws Exception {
        for (String body : new String[]{"", "null", "[]", "{}", "{\"name\":null}",
                "{\"name\":1}", "{\"name\":\"Prueba\",\"unknown\":true}", "{\"name\":"}) {
            invalid(json(patch("/api/communities/01"), body));
        }
        String name = "🚚".repeat(200);
        json(patch("/api/communities/01"), "{\"name\":\"" + name + "\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value(name));
        invalid(json(patch("/api/communities/01"), "{\"name\":\"" + name + "a\"}"));
        perform(get("/api/municipalities").param("search", name).param("size", "100"))
                .andExpect(status().isOk());
        invalid(get("/api/municipalities").param("search", name + "a"));
        invalid(get("/api/municipalities").param("page", "-1"));
        invalid(get("/api/municipalities").param("size", "0"));
        perform(get("/api/municipalities").param("page", "2147483647").param("size", "100"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.items.length()").value(0));
    }

    @Test
    void checksAllSeededCapitalsAndZones() {
        // Parejas capital/zona de la tabla territorial del enunciado.
        String expected = """
                01:01059:3 02:02003:4 03:03014:2 04:04013:1 05:05019:4 06:06015:1
                08:08019:2 09:09059:4 10:10037:1 11:11012:1 12:12040:2 13:13034:4
                14:14021:1 15:15030:3 16:16078:4 17:17079:2 18:18087:1 19:19130:4
                20:20069:3 21:21041:1 22:22125:3 23:23050:1 24:24089:4 25:25120:2
                26:26089:3 27:27028:3 28:28079:4 29:29067:1 30:30030:2 31:31201:3
                32:32054:3 33:33044:3 34:34120:4 36:36038:3 37:37274:4 39:39075:3
                40:40194:4 41:41091:1 42:42173:4 43:43148:2 44:44216:3 45:45168:4
                46:46250:2 47:47186:4 48:48020:3 49:49275:4 50:50297:3
                """;
        assertThat(jdbc.sql("""
                SELECT CONCAT(code, ':', capital_code, ':', zone_id) FROM provinces ORDER BY code
                """).query(String.class).list()).containsExactly(expected.strip().split("\\s+"));
    }

    @Test
    void databaseProtectsTerritorialCodesAndRequiredReferences() {
        for (String sql : new String[]{
                "INSERT INTO autonomous_communities VALUES ('04', 'Excluida')",
                "INSERT INTO provinces VALUES ('07', 'Excluida', '01', 1, NULL)",
                "INSERT INTO municipalities VALUES ('98001', 'Prefijo incorrecto', '01')",
                "UPDATE provinces SET zone_id = NULL WHERE code = '01'",
                "UPDATE provinces SET community_code = '98' WHERE code = '01'"}) {
            assertThatThrownBy(() -> jdbc.sql(sql).update())
                    .isInstanceOf(DataIntegrityViolationException.class);
        }
    }

    private ResultActions perform(MockHttpServletRequestBuilder request) throws Exception {
        return http.perform(request.with(httpBasic("user", "test-catalog")))
                .andExpect(TerritorialContractTest.matchesResponse());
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
