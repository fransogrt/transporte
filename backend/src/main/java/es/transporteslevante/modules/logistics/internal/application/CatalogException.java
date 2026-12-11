package es.transporteslevante.modules.logistics.internal.application;

import org.springframework.http.HttpStatus;

public final class CatalogException extends RuntimeException {

    private final HttpStatus status;

    private CatalogException(HttpStatus status, String message) {
        super(message);
        this.status = status;
    }

    public static CatalogException invalid(String message) {
        return new CatalogException(HttpStatus.BAD_REQUEST, message);
    }

    public static CatalogException missing() {
        return new CatalogException(HttpStatus.NOT_FOUND, "El código solicitado no existe.");
    }

    public HttpStatus status() {
        return status;
    }
}
