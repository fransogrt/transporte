package es.transporteslevante.infrastructure.config;

import javax.sql.DataSource;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.support.SQLErrorCodeSQLExceptionTranslator;
import org.springframework.jdbc.support.SQLExceptionTranslator;

/**
 * Traducción de errores de base de datos por códigos del motor, compartida por
 * JDBC y JPA. Spring Boot la instala en el dialecto JPA para Hibernate cuando
 * existe un único bean. Sin ella, esa traducción solo atiende al tipo de excepción
 * de Hibernate, que devuelve la misma para un código duplicado (1062) y para un
 * registro referenciado (1451): ambos acabarían devolviendo el mismo error 409.
 */
@Configuration(proxyBeanMethods = false)
public class DataAccessConfig {

    @Bean
    SQLExceptionTranslator sqlExceptionTranslator(DataSource dataSource) {
        return new SQLErrorCodeSQLExceptionTranslator(dataSource);
    }
}
