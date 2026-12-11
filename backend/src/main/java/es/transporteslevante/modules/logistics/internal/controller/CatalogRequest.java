package es.transporteslevante.modules.logistics.internal.controller;

import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;

import es.transporteslevante.modules.logistics.internal.application.CatalogException;

final class CatalogRequest {

    private static final Pattern TERRITORIAL_CODE = Pattern.compile("[0-9]{2}");
    private static final Pattern MUNICIPAL_CODE = Pattern.compile("[0-9]{5}");
    private static final int MAX_TEXT_LENGTH = 200;

    private CatalogRequest() {
    }

    static void checkFields(Map<String, Object> input, String... allowed) {
        if (input.isEmpty() || !Set.of(allowed).containsAll(input.keySet())) {
            throw CatalogException.invalid("El cuerpo debe incluir al menos un campo permitido.");
        }
    }

    static String territorialCode(Object value) {
        return code(value, TERRITORIAL_CODE, 2);
    }

    static String municipalityCode(Object value) {
        return code(value, MUNICIPAL_CODE, 5);
    }

    private static String code(Object value, Pattern format, int length) {
        if (value instanceof String text && format.matcher(text).matches()) {
            return text;
        }
        throw CatalogException.invalid("El código debe ser un texto de " + length + " dígitos.");
    }

    static String name(Object value) {
        if (!(value instanceof String text) || text.isBlank() || tooLong(text)) {
            throw CatalogException.invalid("El nombre es obligatorio y admite como máximo 200 caracteres.");
        }
        return text.strip();
    }

    static long zoneId(Object value) {
        if ((value instanceof Integer || value instanceof Long) && ((Number) value).longValue() > 0) {
            return ((Number) value).longValue();
        }
        throw CatalogException.invalid("El identificador de zona debe ser un entero positivo.");
    }

    static void checkSearch(String search, int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw CatalogException.invalid("La página debe ser no negativa y el tamaño debe estar entre 1 y 100.");
        }
        if (search != null && tooLong(search)) {
            throw CatalogException.invalid("La búsqueda admite como máximo 200 caracteres.");
        }
    }

    private static boolean tooLong(String text) {
        return text.codePointCount(0, text.length()) > MAX_TEXT_LENGTH;
    }
}
