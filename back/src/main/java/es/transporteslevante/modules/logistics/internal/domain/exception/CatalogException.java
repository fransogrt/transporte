package es.transporteslevante.modules.logistics.internal.domain.exception;

public final class CatalogException extends RuntimeException {

    /** Qué respuesta corresponde a cada rechazo del catálogo. */
    private enum Kind {
        INVALID, MISSING, CONFLICT
    }

    private final Kind kind;

    private CatalogException(Kind kind, String message) {
        super(message);
        this.kind = kind;
    }

    public static CatalogException invalid(String message) {
        return new CatalogException(Kind.INVALID, message);
    }

    public static CatalogException missing() {
        return new CatalogException(Kind.MISSING, "El código solicitado no existe.");
    }

    /** Una baja cuyas dependencias la impiden, con el motivo que la explica. */
    public static CatalogException conflict(String message) {
        return new CatalogException(Kind.CONFLICT, message);
    }

    public boolean isMissing() {
        return kind == Kind.MISSING;
    }

    public boolean isConflict() {
        return kind == Kind.CONFLICT;
    }
}
