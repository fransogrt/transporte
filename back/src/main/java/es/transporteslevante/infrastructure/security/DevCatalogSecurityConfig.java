package es.transporteslevante.infrastructure.security;

import java.io.IOException;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import jakarta.servlet.DispatcherType;

import org.springframework.context.annotation.Profile;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.csrf.CookieCsrfTokenRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.XorCsrfTokenRequestAttributeHandler;
import org.springframework.web.filter.OncePerRequestFilter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Seguridad del perfil de desarrollo {@code dev}. Deja acceder anónimamente
 * al catálogo territorial para conectar la SPA con el backend mientras no
 * exista la autenticación de trabajadores; todo lo demás sigue exigiendo la
 * seguridad predeterminada de Spring. La protección CSRF permanece activa:
 * el token se publica en una cookie legible y la SPA lo devuelve en la
 * cabecera del contrato. El perfil solo se activa de forma explícita y el
 * servidor escucha únicamente en la máquina local.
 */
@Configuration(proxyBeanMethods = false)
@Profile("dev")
public class DevCatalogSecurityConfig {

    /** Rutas del catálogo territorial: lo único que el perfil deja anónimo. */
    private static final String[] CATALOGO = {"/api/communities", "/api/communities/**", "/api/provinces",
            "/api/provinces/**", "/api/municipalities", "/api/municipalities/**", "/api/logistic-zones"};

    @Bean
    SecurityFilterChain devCatalogSecurity(HttpSecurity http) throws Exception {
        CookieCsrfTokenRepository tokens = CookieCsrfTokenRepository.withHttpOnlyFalse();
        tokens.setHeaderName("X-CSRF-TOKEN");
        // La SPA lee la cookie y devuelve el token tal cual en la cabecera del contrato. El
        // enmascaramiento XOR por defecto protege un token renderizado en la respuesta del
        // servidor; aquí no se renderiza y rechazaría el valor de la cookie, así que solo se
        // conserva su {@code handle()}, que prepara el token diferido.
        XorCsrfTokenRequestAttributeHandler xor = new XorCsrfTokenRequestAttributeHandler();
        http.authorizeHttpRequests(auth -> auth
                // El contenedor reenvía a /error, con tipo de despacho ERROR, toda respuesta con
                // error que él mismo emite (un CSRF rechazado, un método no permitido). Si ese
                // reenvío exigiera autenticación, el 403 del contrato se volvería un 401 con reto
                // Basic, que pide autenticarse a quien no tiene cómo hacerlo.
                .dispatcherTypeMatchers(DispatcherType.ERROR).permitAll()
                .requestMatchers(CATALOGO).permitAll().anyRequest().authenticated())
                // Lo que no es catálogo conserva el acceso predeterminado: HTTP básico y formulario.
                .httpBasic(Customizer.withDefaults()).formLogin(Customizer.withDefaults())
                .csrf(csrf -> csrf.csrfTokenRepository(tokens).csrfTokenRequestHandler(xor::handle))
                .addFilterAfter(new CsrfCookieFilter(), CsrfFilter.class);
        return http.build();
    }
}

/** Fuerza la emisión de la cookie del token: sin leerlo, el token diferido nunca se guarda. */
final class CsrfCookieFilter extends OncePerRequestFilter {

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        CsrfToken token = (CsrfToken) request.getAttribute(CsrfToken.class.getName());
        if (token != null) {
            token.getToken();
        }
        chain.doFilter(request, response);
    }
}
