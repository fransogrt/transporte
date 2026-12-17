package es.transporteslevante.modules.logistics;

import java.util.ArrayList;
import java.util.List;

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

import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.model.detail.CommunityDetail;
import es.transporteslevante.modules.logistics.internal.domain.model.detail.ProvinceDetail;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.endsWith;
import static org.hamcrest.Matchers.nullValue;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = { CatalogTestDatabase.SECURITY, CatalogTestDatabase.STATEMENT_INSPECTOR,
        CatalogTestDatabase.LOCK_TIMEOUT })
@AutoConfigureMockMvc
@EnabledIfEnvironmentVariable(named = "TERRITORIAL_DB_TEST_URL", matches = "jdbc:mariadb:.*")
@Transactional
class CatalogIntegrationTest {

    @Autowired
    private MockMvc http;

    @Autowired
    private JdbcClient jdbc;

    @Autowired
    private CatalogService service;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        CatalogTestDatabase.database(registry);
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
        perform(get("/api/communities/98")).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.detail").value("El código solicitado no existe."));
        perform(get("/api/provinces/98")).andExpect(status().isNotFound());
        perform(get("/api/municipalities/98001")).andExpect(status().isNotFound());
    }

    @Test
    void reportsMissingRecordsInsteadOfChangingOrDeletingThem() throws Exception {
        for (String[] resource : new String[][]{{"communities", "99"}, {"provinces", "99"}, {"municipalities", "99001"}}) {
            missing(json(patch("/api/" + resource[0] + "/" + resource[1]), "{\"name\":\"Inexistente\"}"));
            missing(perform(delete("/api/" + resource[0] + "/" + resource[1]).with(csrf())));
        }
        // La provincia inexistente se informa aunque el cuerpo acumule otros errores.
        missing(json(patch("/api/provinces/99"),
                "{\"communityCode\":\"98\",\"zoneId\":99,\"capitalCode\":\"03014\"}"));
    }

    @Test
    void rejectsInvalidChangesAndExcludedTerritoriesWithTheirMessage() throws Exception {
        perform(get("/api/provinces/07")).andExpect(status().isNotFound());
        perform(get("/api/municipalities").param("provinceCode", "07"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(0));
        invalid(json(patch("/api/provinces/98"), """
                {"zoneId":0}
                """), "El identificador de zona debe ser un entero positivo.");
        invalid(json(patch("/api/municipalities/98001"), """
                {"name":" "}
                """), "El nombre es obligatorio y admite como máximo 200 caracteres.");
        invalid(json(post("/api/communities"), "{\"code\":\"04\",\"name\":\"Illes Balears\"}"),
                "El territorio queda fuera de la cobertura peninsular.");
        invalid(json(post("/api/provinces"), "{\"code\":\"35\",\"name\":\"Las Palmas\",\"communityCode\":\"01\",\"zoneId\":1}"),
                "El territorio queda fuera de la cobertura peninsular.");
        invalid(json(post("/api/municipalities"), "{\"code\":\"51001\",\"name\":\"Ceuta\",\"provinceCode\":\"51\"}"),
                "El territorio queda fuera de la cobertura peninsular.");
        invalid(json(post("/api/communities"), "{\"code\":1,\"name\":\"Andalucía\"}"),
                "El código debe ser un texto de 2 dígitos.");
        invalid(json(post("/api/provinces"), "{\"code\":\"98\",\"name\":\"Prueba\",\"communityCode\":\"01\",\"zoneId\":1,\"capitalCode\":\"01059\"}"),
                "El cuerpo debe incluir al menos un campo permitido.");
        invalid(json(patch("/api/communities/01"), "{\"code\":\"02\"}"),
                "El cuerpo debe incluir al menos un campo permitido.");
        invalid(json(patch("/api/provinces/01"), "{\"code\":\"02\"}"),
                "El cuerpo debe incluir al menos un campo permitido.");
        invalid(json(patch("/api/municipalities/01001"), "{\"provinceCode\":\"02\"}"),
                "El cuerpo debe incluir al menos un campo permitido.");
        invalid(json(patch("/api/provinces/01"), "{\"capitalCode\":\"03014\"}"),
                "La capital debe ser un municipio de la propia provincia.");
        invalid(json(patch("/api/provinces/01"), "{\"zoneId\":99}"), "La zona indicada no existe.");
        invalid(json(post("/api/municipalities"), "{\"code\":\"98001\",\"provinceCode\":\"01\",\"name\":\"Prueba\"}"),
                "El código del municipio debe empezar por el de su provincia existente.");
    }

    @Test
    void reportsConflictsForReferencedRecordsWithoutCascading() throws Exception {
        String referenced = "La operación entra en conflicto con referencias existentes.";
        long provinces = provincesOf("01");
        long municipalities = municipalitiesOf("01");
        conflict(perform(delete("/api/communities/01").with(csrf())), referenced);
        conflict(perform(delete("/api/provinces/01").with(csrf())), referenced);
        conflict(perform(delete("/api/municipalities/03014").with(csrf())), referenced);
        json(patch("/api/provinces/14"), "{\"capitalCode\":null}").andExpect(status().isOk());
        conflict(perform(delete("/api/municipalities/14021").with(csrf())), referenced);
        // Las bajas restringidas no arrastran nada: los registros referenciados siguen en su sitio.
        assertThat(provincesOf("01")).isEqualTo(provinces);
        assertThat(municipalitiesOf("01")).isEqualTo(municipalities);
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
    void rejectsMissingReferencesWithTheirMessage() throws Exception {
        invalid(json(post("/api/provinces"),
                "{\"code\":\"98\",\"name\":\"Prueba\",\"communityCode\":\"98\",\"zoneId\":1}"),
                "La comunidad indicada no existe.");
        invalid(json(patch("/api/provinces/01"), "{\"communityCode\":\"98\"}"),
                "La comunidad indicada no existe.");
        invalid(json(post("/api/municipalities"),
                "{\"code\":\"98001\",\"name\":\"Prueba\",\"provinceCode\":\"98\"}"),
                "El código del municipio debe empezar por el de su provincia existente.");
        invalid(json(patch("/api/provinces/01"), "{\"capitalCode\":\"01999\"}"),
                "La capital debe ser un municipio de la propia provincia.");
        invalid(json(patch("/api/provinces/01"), "{\"communityCode\":\"98\",\"capitalCode\":\"03014\"}"),
                "La capital debe ser un municipio de la propia provincia.");
        invalid(json(patch("/api/provinces/01"), "{\"zoneId\":99,\"capitalCode\":\"01999\"}"),
                "La zona indicada no existe.");
        invalid(json(patch("/api/provinces/01"), "{\"communityCode\":\"98\",\"zoneId\":99}"),
                "La comunidad indicada no existe.");
    }

    @Test
    void listsCommunitiesWithOneStatementThatDoesNotReadMunicipalities() {
        List<String> statements = SqlCollector.record(() -> service.communities());

        assertThat(statements).singleElement().satisfies(sql -> assertThat(sql)
                .contains("from autonomous_communities").doesNotContain("municipalities"));
    }

    @Test
    void opensACommunityWithItsProvincesInTwoStatementsWithoutListingTheirMunicipalities() {
        long andalucia = provincesOf("01");
        assertThat(andalucia).isNotEqualTo(provincesOf("09"));

        List<String> few = SqlCollector.record(() -> service.communityDetail("01"));
        List<String> many = SqlCollector.record(() -> service.communityDetail("09"));
        CommunityDetail detail = service.communityDetail("01");

        // Los nombres del centro y de la capital se leen por JOIN: ninguna sentencia lista los
        // municipios de las provincias, y el número no depende de cuántas provincias haya.
        assertThat(few).hasSize(2);
        assertThat(many).hasSize(2);
        assertThat(few).noneMatch(sql -> sql.contains("from municipalities"));
        assertThat(detail.community().name()).isEqualTo("Andalucía");
        assertThat(detail.provinces()).hasSize((int) andalucia).allSatisfy(province -> {
            assertThat(province.community().name()).isEqualTo("Andalucía");
            assertThat(province.zone().name()).isNotBlank();
            assertThat(province.zone().center().name()).isNotBlank();
        });
    }

    @Test
    void opensAProvinceWithAllItsMunicipalitiesWithoutQueryingPerMunicipality() {
        long burgos = municipalitiesOf("09");
        assertThat(burgos).isNotEqualTo(municipalitiesOf("01"));

        List<String> many = SqlCollector.record(() -> service.provinceDetail("09"));
        List<String> few = SqlCollector.record(() -> service.provinceDetail("01"));
        List<String> selector = SqlCollector.record(() -> service.provinceMunicipalities("09"));
        ProvinceDetail detail = service.provinceDetail("09");

        assertThat(many).hasSize(2);
        assertThat(few).hasSize(2);
        assertThat(selector).hasSize(2);
        assertThat(detail.municipalities()).hasSize((int) burgos).allSatisfy(municipality ->
                assertThat(municipality.province().code().value()).isEqualTo("09"));
    }

    @Test
    void keepsListingsToAConstantNumberOfStatements() {
        assertThat(SqlCollector.record(() -> service.provinces(null))).hasSize(1);
        assertThat(SqlCollector.record(() -> service.provinces("10"))).hasSize(1);
        assertThat(SqlCollector.record(() -> service.province("01"))).hasSize(1);
        assertThat(SqlCollector.record(() -> service.zones())).hasSize(1);
        assertThat(SqlCollector.record(() -> service.municipalities(null, null, 0, 100))).hasSize(2);
        assertThat(SqlCollector.record(() -> service.municipalities("09", "a", 3, 25))).hasSize(2);
    }

    @Test
    void locksOnlyTheRowBeingEdited() {
        List<String> community = SqlCollector.record(() -> service.renameCommunity("01", "Nombre de prueba"));
        List<String> municipality = SqlCollector.record(() -> service.renameMunicipality("01001", "Nombre de prueba"));
        List<String> province = SqlCollector.record(() -> service.updateProvince("01", "Nombre de prueba", null, null, false, null));

        // La asociación diferida a la provincia se lee aparte, nunca arrastrada por el bloqueo.
        assertThat(community).hasSize(2);
        assertThat(municipality).hasSize(3);
        assertThat(province).hasSize(3);
        assertThat(community.get(0)).contains("from autonomous_communities").contains("for update").doesNotContain("join");
        assertThat(municipality.get(0)).contains("from municipalities").contains("for update").doesNotContain("join");
        assertThat(province.get(0)).contains("from provinces").contains("for update").doesNotContain("join");
    }

    @Test
    void distinguishesAnEmptyLevelFromAMissingRecordAndFromAPartialPage() throws Exception {
        json(post("/api/communities"), "{\"code\":\"97\",\"name\":\"Sin provincias\"}").andExpect(status().isCreated());
        json(post("/api/communities"), "{\"code\":\"98\",\"name\":\"Sin municipios\"}").andExpect(status().isCreated());
        json(post("/api/provinces"),
                "{\"code\":\"98\",\"name\":\"Sin municipios\",\"communityCode\":\"98\",\"zoneId\":1}")
                .andExpect(status().isCreated());
        var page = service.municipalities("09", null, 0, 25);
        ProvinceDetail detail = service.provinceDetail("09");

        // Una lista vacía significa que no hay hijos; un registro ausente es un error.
        assertThat(service.communityDetail("97").provinces()).isEmpty();
        assertThat(service.provinceDetail("98").municipalities()).isEmpty();
        assertThatThrownBy(() -> service.communityDetail("96")).isInstanceOf(CatalogException.class);
        // La página del mantenimiento es parcial; el detalle del selector es completo.
        assertThat(page.items()).hasSize(25);
        assertThat(page.totalElements()).isEqualTo(371);
        assertThat(detail.municipalities()).hasSize(371);
    }

    private long provincesOf(String community) {
        return jdbc.sql("SELECT COUNT(*) FROM provinces WHERE community_code = :community")
                .param("community", community).query(Long.class).single();
    }

    private long municipalitiesOf(String province) {
        return jdbc.sql("SELECT COUNT(*) FROM municipalities WHERE province_code = :province")
                .param("province", province).query(Long.class).single();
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
        return CatalogRequests.perform(http, request);
    }

    private ResultActions json(MockHttpServletRequestBuilder request, String body) throws Exception {
        return CatalogRequests.json(http, request, body);
    }

    private void invalid(MockHttpServletRequestBuilder request) throws Exception {
        invalid(perform(request));
    }

    private void invalid(ResultActions result, String detail) throws Exception {
        invalid(result).andExpect(jsonPath("$.detail").value(detail));
    }

    private ResultActions invalid(ResultActions result) throws Exception {
        return result.andExpect(status().isBadRequest())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(400));
    }

    private void missing(ResultActions result) throws Exception {
        result.andExpect(status().isNotFound())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.status").value(404))
                .andExpect(jsonPath("$.detail").value("El código solicitado no existe."));
    }

    private void conflict(ResultActions result, String detail) throws Exception {
        CatalogRequests.conflict(result, detail);
    }
}
