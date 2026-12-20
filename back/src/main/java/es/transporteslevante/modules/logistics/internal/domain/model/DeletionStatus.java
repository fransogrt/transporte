package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.ArrayList;
import java.util.List;

/**
 * Capacidad de eliminación de un territorio del catálogo. El servidor la
 * calcula para cada respuesta y vuelve a evaluarla bajo bloqueo al ejecutar
 * una baja, de modo que la interfaz y la operación aplican la misma regla.
 *
 * @param canDelete la eliminación ordinaria está permitida
 * @param blockedReason por qué no lo está; {@code null} cuando sí lo está
 * @param lastCapital el municipio es la capital y el último de su provincia,
 *     sin otras dependencias: admite la eliminación excepcional con
 *     confirmación expresa
 */
public record DeletionStatus(boolean canDelete, String blockedReason, boolean lastCapital) {

    private static final DeletionStatus DELETABLE = new DeletionStatus(true, null, false);

    /** Una comunidad sin provincias y una provincia sin municipios se eliminan. */
    public static DeletionStatus withoutChildren(long childCount, String singular, String plural) {
        if (childCount == 0) {
            return DELETABLE;
        }
        String children = childCount == 1 ? "1 " + singular : childCount + " " + plural;
        return new DeletionStatus(false, "tiene " + children, false);
    }

    /**
     * Un municipio no se elimina si es capital de su provincia o centro de una
     * zona logística. Es la última capital cuando, además de ser capital, no
     * queda ningún otro municipio en la provincia y ninguna zona lo tiene por
     * centro.
     */
    public static DeletionStatus ofMunicipality(boolean capital, boolean lastOfProvince, String centerZoneName) {
        List<String> reasons = new ArrayList<>();
        if (capital) {
            reasons.add(lastOfProvince ? "es la capital y el último municipio de su provincia"
                    : "es la capital de su provincia");
        }
        if (centerZoneName != null) {
            reasons.add("es el centro de la zona logística " + centerZoneName);
        }
        if (reasons.isEmpty()) {
            return DELETABLE;
        }
        boolean exceptional = capital && lastOfProvince && centerZoneName == null;
        return new DeletionStatus(false, String.join(" y ", reasons), exceptional);
    }
}
