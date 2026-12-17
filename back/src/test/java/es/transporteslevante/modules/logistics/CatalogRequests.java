package es.transporteslevante.modules.logistics;

import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Peticiones autenticadas al catálogo que contrastan cada respuesta con el
 * contrato OpenAPI.
 */
final class CatalogRequests {

    private CatalogRequests() {
    }

    static ResultActions perform(MockMvc http, MockHttpServletRequestBuilder request) throws Exception {
        return http.perform(request.with(httpBasic("user", CatalogTestDatabase.PASSWORD)))
                .andExpect(TerritorialContractTest.matchesResponse());
    }

    static ResultActions json(MockMvc http, MockHttpServletRequestBuilder request, String body) throws Exception {
        return perform(http, request.with(csrf()).contentType(MediaType.APPLICATION_JSON).content(body));
    }

    static ResultActions conflict(ResultActions result, String detail) throws Exception {
        return result.andExpect(status().isConflict())
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_PROBLEM_JSON))
                .andExpect(jsonPath("$.detail").value(detail));
    }
}
