package es.transporteslevante.modules.logistics.internal.controller.dto;

import java.math.BigDecimal;
import java.util.Map;
import java.util.Set;

import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
import es.transporteslevante.modules.logistics.internal.domain.model.value.TerritorialName;

public final class CatalogRequest {

    private static final int MAX_SEARCH_LENGTH = 200;

    private CatalogRequest() {
    }

    public static void checkFields(Map<String, Object> input, String... allowed) {
        if (input.isEmpty() || !Set.of(allowed).containsAll(input.keySet())) {
            throw CatalogException.invalid("El cuerpo debe incluir al menos un campo permitido.");
        }
    }

    public static String territorialCode(Object value) {
        return IneCode.validateTerritorial(value instanceof String text ? text : null);
    }

    public static String municipalityCode(Object value) {
        return new MunicipalityCode(value instanceof String text ? text : null).value();
    }

    public static Long municipalityId(Object value) {
        if (value instanceof Number number) {
            try {
                long id = new BigDecimal(number.toString()).longValueExact();
                if (id > 0) {
                    return id;
                }
            } catch (NumberFormatException | ArithmeticException ignored) {
                // No redondear un identificador fraccionario o fuera de rango.
            }
        }
        throw CatalogException.invalid("El identificador del municipio debe ser un entero positivo.");
    }

    public static Long capitalId(Map<String, Object> input) {
        if (!input.containsKey("capitalId")) {
            return null;
        }
        if (input.get("capitalCode") == null) {
            throw CatalogException.invalid("Indica el código de la capital.");
        }
        return municipalityId(input.get("capitalId"));
    }

    public static String name(Object value) {
        return TerritorialName.normalize(value instanceof String text ? text : null);
    }

    public static long zoneId(Object value) {
        if (value instanceof Number number) {
            try {
                return LogisticZone.validateId(new BigDecimal(number.toString()).longValueExact());
            } catch (NumberFormatException | ArithmeticException ignored) {
                // OpenAPI integer admite 1.0, pero no fracciones ni desbordamientos.
            }
        }
        throw CatalogException.invalid("El identificador de zona debe ser un entero positivo.");
    }

    public static void checkSearch(String search, int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw CatalogException.invalid("La página debe ser no negativa y el tamaño debe estar entre 1 y 100.");
        }
        if (search != null && search.codePointCount(0, search.length()) > MAX_SEARCH_LENGTH) {
            throw CatalogException.invalid("La búsqueda admite como máximo 200 caracteres.");
        }
    }

    /** Orden del listado municipal: solo los campos admitidos por el dominio. */
    public static MunicipalityOrder municipalityOrder(String sort, String order) {
        return MunicipalityOrder.of(sort, order);
    }
}
