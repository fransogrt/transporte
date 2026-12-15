package es.transporteslevante.modules.logistics.internal.domain.exception;

public final class CatalogException extends RuntimeException {

    private final boolean missing;

    private CatalogException(boolean missing, String message) {
        super(message);
        this.missing = missing;
    }

    public static CatalogException invalid(String message) {
        return new CatalogException(false, message);
    }

    public static CatalogException missing() {
        return new CatalogException(true, "El código solicitado no existe.");
    }

    public boolean isMissing() {
        return missing;
    }
}
