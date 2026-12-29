package es.transporteslevante.modules.logistics;

import java.util.ArrayList;
import java.util.List;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.ApplicationContext;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.infrastructure.security.DevCatalogSecurityConfig;
import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityDetail;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceDetail;
import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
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

    @Autowired
    private ApplicationContext applicationContext;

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
        assertThat(jdbc.sql("SELECT COUNT(*) FROM provinces WHERE capital_id IS NULL OR zone_id IS NULL")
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
        // Una capital asignada no se retira: se sustituye por otro municipio de la propia provincia.
        json(post("/api/municipalities"), """
                {"code":"98002","name":"Segundo municipio","provinceCode":"98"}
                """).andExpect(status().isCreated());
        invalid(json(patch("/api/provinces/98"), """
                {"capitalCode":null}
                """), "Una capital asignada no se retira: sustitúyela por otro municipio de la provincia.");
        perform(get("/api/provinces/98"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.capitalCode").value("98001"))
                .andExpect(jsonPath("$.capitalName").value("Municipio editado"))
                .andExpect(jsonPath("$.zoneName").value("Levante"))
                .andExpect(jsonPath("$.childCount").value(2))
                .andExpect(jsonPath("$.canDelete").value(false))
                .andExpect(jsonPath("$.deleteBlockedReason").value("tiene 2 municipios"));
        json(patch("/api/provinces/98"), """
                {"capitalCode":"98002"}
                """).andExpect(status().isOk()).andExpect(jsonPath("$.capitalCode").value("98002"))
                .andExpect(jsonPath("$.capitalName").value("Segundo municipio"));
        // Liberada de la capital, la antigua capital se elimina de forma ordinaria.
        perform(get("/api/municipalities/98001")).andExpect(status().isOk())
                .andExpect(jsonPath("$.canDelete").value(true))
                .andExpect(jsonPath("$.deleteBlockedReason").value(nullValue()))
                .andExpect(jsonPath("$.lastCapital").value(false));
        perform(delete("/api/municipalities/98001").with(csrf())).andExpect(status().isNoContent());
        // La nueva capital es el último municipio: la baja ordinaria se rechaza y solo la
        // confirmación expresa la elimina, retirando la capital en la misma transacción.
        perform(get("/api/municipalities/98002")).andExpect(status().isOk())
                .andExpect(jsonPath("$.canDelete").value(false))
                .andExpect(jsonPath("$.deleteBlockedReason")
                        .value("es la capital y el último municipio de su provincia"))
                .andExpect(jsonPath("$.lastCapital").value(true));
        conflict(perform(delete("/api/municipalities/98002").with(csrf())),
                "La operación entra en conflicto con referencias existentes.");
        perform(delete("/api/municipalities/98002").param("allowLastCapital", "true").with(csrf()))
                .andExpect(status().isNoContent());
        perform(get("/api/provinces/98")).andExpect(status().isOk())
                .andExpect(jsonPath("$.capitalCode").value(nullValue()))
                .andExpect(jsonPath("$.capitalName").value(nullValue()))
                .andExpect(jsonPath("$.childCount").value(0))
                .andExpect(jsonPath("$.canDelete").value(true))
                .andExpect(jsonPath("$.deleteBlockedReason").value(nullValue()));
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
        invalid(json(patch("/api/municipalities/01001"), "{\"code\":\"02\"}"),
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
        // La API no retira una capital asignada; se sustituye aquí para comprobar que el centro
        // de zona sigue impidiendo la baja aunque Córdoba ya no sea capital de su provincia.
        jdbc.sql("UPDATE provinces SET capital_id = (SELECT id FROM municipalities WHERE code = '14001') WHERE code = '14'").update();
        conflict(perform(delete("/api/municipalities/14021").with(csrf())), referenced);
        // Tampoco la confirmación de la última capital salta la dependencia del centro de zona.
        conflict(perform(delete("/api/municipalities/14021").param("allowLastCapital", "true").with(csrf())),
                "El municipio no se puede eliminar: es el centro de la zona logística Andalucía.");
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
        // Sin el perfil `dev` no hay cadena de seguridad propia: rige la predeterminada de Spring.
        assertThat(applicationContext.getBeanNamesForType(DevCatalogSecurityConfig.class)).isEmpty();
    }

    @Test
    void databaseAlsoRejectsACapitalFromAnotherProvince() {
        assertThatThrownBy(() -> jdbc.sql("UPDATE provinces SET capital_id = (SELECT id FROM municipalities WHERE code = '03014') WHERE code = '01'").update())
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
        assertThat(SqlCollector.record(() -> service.municipalities(null, null, 0, 100, MunicipalityOrder.BY_CODE))).hasSize(2);
        assertThat(SqlCollector.record(() -> service.municipalities("09", "a", 3, 25, MunicipalityOrder.BY_CODE))).hasSize(2);
    }

    @Test
    void locksOnlyTheRowBeingEdited() {
        List<String> community = SqlCollector.record(() -> service.renameCommunity("01", "Nombre de prueba"));
        List<String> municipality = SqlCollector.record(() -> service.updateMunicipality("01001", "Nombre de prueba", null, null));
        List<String> province = SqlCollector.record(() -> service.updateProvince("01", "Nombre de prueba", null, null, false, null, null));

        // La asociación diferida a la provincia se lee aparte, nunca arrastrada por el bloqueo, y
        // la respuesta se compone con una proyección agregada: el número no depende de las filas.
        assertThat(community).hasSize(3);
        assertThat(municipality).hasSize(4);
        assertThat(province).hasSize(4);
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
        var page = service.municipalities("09", null, 0, 25, MunicipalityOrder.BY_CODE);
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


    @Test
    void retiresTheLastCapitalBeforeTheDeletion() throws Exception {
        json(post("/api/communities"), "{\"code\":\"97\",\"name\":\"De prueba\"}").andExpect(status().isCreated());
        json(post("/api/provinces"), "{\"code\":\"97\",\"name\":\"De prueba\",\"communityCode\":\"97\",\"zoneId\":1}")
                .andExpect(status().isCreated());
        json(post("/api/municipalities"), "{\"code\":\"97001\",\"name\":\"Capital\",\"provinceCode\":\"97\"}")
                .andExpect(status().isCreated());
        json(patch("/api/provinces/97"), "{\"capitalCode\":\"97001\"}").andExpect(status().isOk());

        List<String> statements = SqlCollector.record(() -> service.deleteMunicipality("97001", true, null));

        // Los hechos se leen en una sola sentencia agregada y la capital se retira antes de la
        // baja. Las filas ya están en el contexto de persistencia de la prueba, así que los
        // bloqueos los comprueba la clase sin transacción de prueba.
        assertThat(statements).hasSize(5);
        assertThat(statements.get(0)).contains("from provinces");
        assertThat(statements.get(1)).contains("from municipalities").contains("for update");
        assertThat(statements.get(2)).contains("centro_zona").doesNotContain("for update");
        assertThat(statements.get(3)).startsWith("update provinces");
        assertThat(statements.get(4)).startsWith("delete").contains("from municipalities");
        assertThat(service.province("97").capitalCode()).isNull();
        assertThat(service.municipalities("97", null, 0, 25, MunicipalityOrder.BY_CODE).totalElements()).isZero();
    }

    @Test
    void anExceptionalDeletionWhoseConditionsNoLongerHoldChangesNothing() throws Exception {
        json(post("/api/provinces"), "{\"code\":\"97\",\"name\":\"De prueba\",\"communityCode\":\"01\",\"zoneId\":1}")
                .andExpect(status().isCreated());
        json(post("/api/municipalities"), "{\"code\":\"97001\",\"name\":\"Capital\",\"provinceCode\":\"97\"}")
                .andExpect(status().isCreated());
        json(patch("/api/provinces/97"), "{\"capitalCode\":\"97001\"}").andExpect(status().isOk());
        // La lista todavía la muestra como última capital, pero ya hay otro municipio.
        json(post("/api/municipalities"), "{\"code\":\"97002\",\"name\":\"Hermano\",\"provinceCode\":\"97\"}")
                .andExpect(status().isCreated());

        assertThatThrownBy(() -> service.deleteMunicipality("97001", true, null))
                .isInstanceOf(CatalogException.class)
                .hasMessage("El municipio no se puede eliminar: es la capital de su provincia.");

        assertThat(service.province("97").capitalCode()).isEqualTo("97001");
        assertThat(service.municipalities("97", null, 0, 25, MunicipalityOrder.BY_CODE).totalElements()).isEqualTo(2);
    }

    @Test
    void listsTerritoriesWithTheirCountsAndDeletionStatus() throws Exception {
        perform(get("/api/communities")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").value("01"))
                .andExpect(jsonPath("$[0].childCount").value(8))
                .andExpect(jsonPath("$[0].canDelete").value(false))
                .andExpect(jsonPath("$[0].deleteBlockedReason").value("tiene 8 provincias"))
                .andExpect(jsonPath("$[?(@.canDelete == true)]").isEmpty());
        perform(get("/api/communities/01")).andExpect(status().isOk())
                .andExpect(jsonPath("$.childCount").value((int) provincesOf("01")));
        perform(get("/api/provinces").param("communityCode", "01")).andExpect(status().isOk())
                .andExpect(jsonPath("$[0].code").value("04"))
                .andExpect(jsonPath("$[0].capitalCode").value("04013"))
                .andExpect(jsonPath("$[0].capitalName").value("Almería"))
                .andExpect(jsonPath("$[0].zoneName").value("Andalucía"))
                .andExpect(jsonPath("$[0].childCount").value((int) municipalitiesOf("04")))
                .andExpect(jsonPath("$[0].canDelete").value(false))
                .andExpect(jsonPath("$[0].deleteBlockedReason")
                        .value("tiene " + municipalitiesOf("04") + " municipios"));
        // Cada provincia declara el recuento real de sus municipios, leído en la misma sentencia.
        var provincias = new ObjectMapper().readTree(perform(get("/api/provinces")).andReturn().getResponse()
                .getContentAsByteArray());
        assertThat(provincias.size()).isEqualTo(47);
        for (var provincia : provincias) {
            assertThat(provincia.path("childCount").asLong())
                    .isEqualTo(municipalitiesOf(provincia.path("code").asText()));
            assertThat(provincia.path("canDelete").asBoolean()).isFalse();
        }
        perform(get("/api/provinces/03")).andExpect(status().isOk())
                .andExpect(jsonPath("$.capitalName").value("Alacant/Alicante"))
                .andExpect(jsonPath("$.zoneName").value("Levante"));
    }

    @Test
    void reportsWhyAMunicipalityCannotBeDeleted() throws Exception {
        perform(get("/api/municipalities/01001")).andExpect(status().isOk())
                .andExpect(jsonPath("$.canDelete").value(true))
                .andExpect(jsonPath("$.deleteBlockedReason").value(nullValue()))
                .andExpect(jsonPath("$.lastCapital").value(false));
        perform(get("/api/municipalities/03014")).andExpect(status().isOk())
                .andExpect(jsonPath("$.canDelete").value(false))
                .andExpect(jsonPath("$.deleteBlockedReason").value("es la capital de su provincia"))
                .andExpect(jsonPath("$.lastCapital").value(false));
        // Córdoba es capital de su provincia y centro de la zona Andalucía.
        perform(get("/api/municipalities/14021")).andExpect(status().isOk())
                .andExpect(jsonPath("$.deleteBlockedReason")
                        .value("es la capital de su provincia y es el centro de la zona logística Andalucía"))
                .andExpect(jsonPath("$.lastCapital").value(false));
        // La lista provincial completa del selector lleva las mismas marcas, fila a fila.
        var completos = new ObjectMapper().readTree(perform(get("/api/provinces/14/municipalities"))
                .andReturn().getResponse().getContentAsByteArray());
        assertThat(completos.size()).isEqualTo((int) municipalitiesOf("14"));
        for (var municipio : completos) {
            boolean capital = municipio.path("code").asText().equals("14021");
            assertThat(municipio.path("canDelete").asBoolean()).isEqualTo(!capital);
        }
        // Y también la página de mantenimiento.
        perform(get("/api/municipalities").param("provinceCode", "14").param("search", "14021"))
                .andExpect(jsonPath("$.items[0].canDelete").value(false))
                .andExpect(jsonPath("$.items[0].lastCapital").value(false));
    }

    @Test
    void rejectsAnExceptionalDeletionOfACapitalThatIsNotTheLastOne() throws Exception {
        // Alicante tiene más municipios: su capital no es la última, ni con confirmación.
        conflict(perform(delete("/api/municipalities/03014").param("allowLastCapital", "true").with(csrf())),
                "El municipio no se puede eliminar: es la capital de su provincia.");
        perform(get("/api/municipalities/03014")).andExpect(status().isOk());
        // Un municipio ordinario se elimina igual con o sin la confirmación.
        json(post("/api/provinces"), "{\"code\":\"97\",\"name\":\"De prueba\",\"communityCode\":\"01\",\"zoneId\":1}")
                .andExpect(status().isCreated());
        json(post("/api/municipalities"), "{\"code\":\"97001\",\"name\":\"Ordinario\",\"provinceCode\":\"97\"}")
                .andExpect(status().isCreated());
        perform(delete("/api/municipalities/97001").param("allowLastCapital", "true").with(csrf()))
                .andExpect(status().isNoContent());
        perform(get("/api/municipalities/97001")).andExpect(status().isNotFound());
    }

    @Test
    void sortsMunicipalitiesByCodeOrNameWithAStableTiebreak() throws Exception {
        var json = new ObjectMapper();
        // Sin parámetros, el orden sigue siendo el de código ascendente.
        assertThat(codesOf(get("/api/municipalities").param("provinceCode", "09").param("size", "100"), json))
                .isEqualTo(jdbc.sql("SELECT code FROM municipalities WHERE province_code = '09' ORDER BY code LIMIT 100")
                        .query(String.class).list());
        // Por nombre, en ambos sentidos, con el código desempatando siempre en sentido ascendente.
        for (String order : new String[]{"asc", "desc"}) {
            assertThat(codesOf(get("/api/municipalities").param("provinceCode", "09").param("sort", "name")
                    .param("order", order).param("size", "100"), json))
                    .isEqualTo(jdbc.sql("SELECT code FROM municipalities WHERE province_code = '09' "
                            + "ORDER BY name " + order + ", code LIMIT 100").query(String.class).list());
        }
        assertThat(codesOf(get("/api/municipalities").param("provinceCode", "09").param("sort", "code")
                .param("order", "desc").param("size", "100"), json))
                .isEqualTo(jdbc.sql("SELECT code FROM municipalities WHERE province_code = '09' ORDER BY code DESC "
                        + "LIMIT 100").query(String.class).list());
        // El orden es estable entre páginas: dos páginas consecutivas reproducen el orden completo.
        List<String> primeras = new ArrayList<>(codesOf(get("/api/municipalities").param("provinceCode", "09")
                .param("sort", "name").param("order", "desc").param("size", "5").param("page", "0"), json));
        primeras.addAll(codesOf(get("/api/municipalities").param("provinceCode", "09").param("sort", "name")
                .param("order", "desc").param("size", "5").param("page", "1"), json));
        assertThat(primeras).isEqualTo(jdbc.sql("SELECT code FROM municipalities WHERE province_code = '09' "
                + "ORDER BY name DESC, code LIMIT 10").query(String.class).list());
        invalid(get("/api/municipalities").param("sort", "population"));
        invalid(get("/api/municipalities").param("order", "sideways"));
    }

    @Test
    void searchesMunicipalitiesIgnoringCaseAndAccents() throws Exception {
        perform(get("/api/municipalities").param("provinceCode", "11").param("search", "cadiz"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.items[0].name").value("Cádiz"));
        perform(get("/api/municipalities").param("provinceCode", "11").param("search", "ÁLCALA"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.items[0].name").value("Alcalá de los Gazules"));
    }


    private long provincesOf(String community) {
        return jdbc.sql("SELECT COUNT(*) FROM provinces WHERE community_code = :community")
                .param("community", community).query(Long.class).single();
    }

    private long municipalitiesOf(String province) {
        return jdbc.sql("SELECT COUNT(*) FROM municipalities WHERE province_code = :province")
                .param("province", province).query(Long.class).single();
    }

    private List<String> codesOf(MockHttpServletRequestBuilder request, ObjectMapper json) throws Exception {
        List<String> codes = new ArrayList<>();
        for (var item : json.readTree(perform(request).andReturn().getResponse().getContentAsByteArray())
                .path("items")) {
            codes.add(item.path("code").asText());
        }
        return codes;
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
                SELECT CONCAT(code, ':', (SELECT code FROM municipalities WHERE id = capital_id), ':', zone_id) FROM provinces ORDER BY code
                """).query(String.class).list()).containsExactly(expected.strip().split("\\s+"));
    }

    @Test
    void databaseProtectsTerritorialCodesAndRequiredReferences() {
        for (String sql : new String[]{
                "INSERT INTO autonomous_communities VALUES ('04', 'Excluida')",
                "INSERT INTO provinces VALUES ('07', 'Excluida', '01', 1, NULL)",
                "INSERT INTO municipalities (code,name,province_code) VALUES ('98001', 'Prefijo incorrecto', '01')",
                "UPDATE provinces SET zone_id = NULL WHERE code = '01'",
                "UPDATE provinces SET community_code = '98' WHERE code = '01'"}) {
            assertThatThrownBy(() -> jdbc.sql(sql).update())
                    .isInstanceOf(DataIntegrityViolationException.class);
        }
    }

    @Test
    void onlyTransfersCanDuplicateCodesAndEachMunicipalityRemainsIndependent() throws Exception {
        var source = service.municipality("01001", null);
        var target = service.municipality("02001", null);
        json(patch("/api/municipalities/01001").param("id", source.id().toString()),
                "{\"provinceCode\":\"02\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value("02001")).andExpect(jsonPath("$.name").value(source.name()));
        perform(get("/api/municipalities/01001")).andExpect(status().isNotFound());
        assertThat(service.provinceMunicipalities("01")).doesNotContain(source);
        assertThat(service.provinceMunicipalities("02")).filteredOn(m -> m.code().equals("02001"))
                .extracting(m -> m.id()).containsExactlyInAnyOrder(source.id(), target.id());
        perform(get("/api/municipalities/02001")).andExpect(status().isConflict());
        perform(delete("/api/municipalities/02001").with(csrf())).andExpect(status().isConflict());
        json(patch("/api/municipalities/02001"), "{\"name\":\"Ambiguo\"}").andExpect(status().isConflict());
        json(post("/api/municipalities"), "{\"code\":\"02001\",\"name\":\"Otro\",\"provinceCode\":\"02\"}")
                .andExpect(status().isConflict());
        json(patch("/api/provinces/02"), "{\"capitalCode\":\"02001\"}").andExpect(status().isConflict());
        json(patch("/api/municipalities/02001").param("id", target.id().toString()),
                "{\"name\":\"" + source.name() + "\"}").andExpect(status().isOk())
                .andExpect(jsonPath("$.sameNameAndCode").value(true));
        perform(get("/api/municipalities").param("search", "02001").param("size", "1"))
                .andExpect(jsonPath("$.items[0].sameNameAndCode").value(true));
        for (Long id : List.of(target.id(), source.id())) {
            json(patch("/api/provinces/02"), "{\"capitalCode\":\"02001\",\"capitalId\":" + id + "}")
                    .andExpect(status().isOk()).andExpect(jsonPath("$.capitalId").value(id.intValue()));
            json(patch("/api/municipalities/02001").param("id", id.toString()), "{\"provinceCode\":\"03\"}")
                    .andExpect(status().isConflict());
        }
        json(patch("/api/municipalities/02001").param("id", target.id().toString()), "{\"name\":\"Otro\"}")
                .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("Otro"));
        perform(delete("/api/municipalities/02001").param("id", target.id().toString()).with(csrf()))
                .andExpect(status().isNoContent());
        perform(get("/api/municipalities/02001")).andExpect(jsonPath("$.name").value(source.name()))
                .andExpect(jsonPath("$.sameNameAndCode").value(false));
    }

    @Test
    void aZoneCenterCannotMoveEvenAfterReplacingTheCapital() throws Exception {
        int center = service.municipality("14021", null).id().intValue();
        perform(get("/api/logistic-zones")).andExpect(jsonPath("$[0].centerId").value(center));
        perform(get("/api/provinces/14")).andExpect(jsonPath("$.zoneCenterId").value(center));
        json(patch("/api/provinces/14"), "{\"capitalCode\":\"14001\"}").andExpect(status().isOk());
        json(patch("/api/municipalities/14021"), "{\"provinceCode\":\"01\",\"name\":\"Otro\"}")
                .andExpect(status().isConflict());
        perform(get("/api/municipalities/14021")).andExpect(jsonPath("$.name").value("Córdoba"));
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
