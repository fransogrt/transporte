package es.transporteslevante.modules.logistics;

import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;
import com.networknt.schema.JsonSchemaFactory;
import com.networknt.schema.SpecVersion;
import io.swagger.v3.parser.OpenAPIV3Parser;
import org.junit.jupiter.api.Test;
import org.springframework.test.web.servlet.ResultMatcher;

import static org.assertj.core.api.Assertions.assertThat;

class TerritorialContractTest {

    private static final Path CONTRACT = Path.of("openapi/territorial-catalog.yaml");
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final JsonNode DOCUMENT = load();
    private static final JsonSchemaFactory SCHEMAS = JsonSchemaFactory.getInstance(SpecVersion.VersionFlag.V202012);

    @Test
    void validatesTheOpenApi31Document() {
        var parsed = new OpenAPIV3Parser().readLocation(CONTRACT.toString(), null, null);
        assertThat(parsed.getMessages()).isEmpty();
        assertThat(parsed.getOpenAPI()).isNotNull();
        assertThat(parsed.getOpenAPI().getOpenapi()).isEqualTo("3.1.0");
    }

    @Test
    void integerSchemaAcceptsIntegralDecimalNotationButNotFractions() throws Exception {
        var schema = DOCUMENT.at("/components/schemas/ProvinceUpdate/properties/zoneId");
        assertValid(schema, JSON.readTree("1.0"));
        assertValid(schema, JSON.readTree("1e0"));
        assertThat(SCHEMAS.getSchema(schema).validate(JSON.readTree("1.5"))).isNotEmpty();
    }

    @Test
    void documentsTheManagementContract() {
        assertThat(names("/paths/~1api~1municipalities/get/parameters")).contains("sort", "order");
        assertThat(names("/paths/~1api~1municipalities~1{code}/delete/parameters"))
                .contains("allowLastCapital");
        for (String schema : List.of("Community", "Province", "Municipality")) {
            assertThat(names("/components/schemas/" + schema + "/required"))
                    .contains("canDelete", "deleteBlockedReason");
        }
        assertThat(names("/components/schemas/Community/required")).contains("childCount");
        assertThat(names("/components/schemas/Province/required"))
                .contains("childCount", "capitalName", "zoneName");
        assertThat(names("/components/schemas/Municipality/required")).contains("lastCapital");
    }

    private static List<String> names(String pointer) {
        List<String> names = new ArrayList<>();
        DOCUMENT.at(pointer).forEach(node -> names.add(node.isTextual() ? node.asText() : node.path("name").asText()));
        return names;
    }

    static ResultMatcher matchesResponse() {
        return result -> {
            String uri = result.getRequest().getRequestURI();
            var paths = DOCUMENT.path("paths");
            String path = null;
            var names = paths.fieldNames();
            while (names.hasNext()) {
                String candidate = names.next();
                if (uri.matches(Pattern.quote(candidate).replace("{code}", "\\E[^/]+\\Q"))) {
                    path = candidate;
                    break;
                }
            }
            assertThat(path).as("Ruta documentada %s", uri).isNotNull();
            var operation = paths.path(path).path(result.getRequest().getMethod().toLowerCase(Locale.ROOT));
            assertThat(operation.isMissingNode()).as("Operación de contrato %s", uri).isFalse();
            int status = result.getResponse().getStatus();
            var response = resolve(operation.path("responses").path(Integer.toString(status)));
            assertThat(response.isMissingNode()).as("Respuesta documentada %s %s", uri, status).isFalse();
            if (status == 204) {
                assertThat(result.getResponse().getContentAsByteArray()).isEmpty();
            } else if (response.has("content")) {
                String media = result.getResponse().getContentType().split(";")[0];
                var schema = response.path("content").path(media).path("schema");
                assertThat(schema.isMissingNode()).as("Tipo documentado %s", media).isFalse();
                assertValid(schema, JSON.readTree(result.getResponse().getContentAsByteArray()));
            }
            if (status == 201) {
                assertThat(result.getResponse().getHeader("Location")).isNotBlank();
            }
        };
    }

    private static void assertValid(JsonNode schema, JsonNode value) {
        // Conserva las referencias locales #/components/schemas del contrato.
        ObjectNode root = JSON.createObjectNode();
        root.set("components", DOCUMENT.path("components"));
        root.setAll((ObjectNode) schema);
        assertThat(SCHEMAS.getSchema(root).validate(value)).isEmpty();
    }

    private static JsonNode resolve(JsonNode node) {
        return node.has("$ref") ? DOCUMENT.at(node.path("$ref").asText().substring(1)) : node;
    }

    private static JsonNode load() {
        try {
            return new ObjectMapper(new YAMLFactory()).readTree(CONTRACT.toFile());
        } catch (Exception exception) {
            throw new IllegalStateException("No se puede leer el contrato territorial", exception);
        }
    }
}
