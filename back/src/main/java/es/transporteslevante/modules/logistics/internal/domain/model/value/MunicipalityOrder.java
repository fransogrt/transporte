package es.transporteslevante.modules.logistics.internal.domain.model.value;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;

/**
 * Orden del listado paginado de municipios. Solo se admiten los campos
 * permitidos, de modo que la ordenación nunca se construye con texto del
 * cliente; el código desempata siempre en sentido ascendente.
 */
public record MunicipalityOrder(Field field, Direction direction) {

    /** Campos por los que se ordena; cualquier otro se rechaza. */
    public enum Field {
        code, name
    }

    /** Sentido de la ordenación. */
    public enum Direction {
        asc, desc
    }

    /** Orden inicial del listado: código INE ascendente. */
    public static final MunicipalityOrder BY_CODE = new MunicipalityOrder(Field.code, Direction.asc);

    /** El código desempata siempre en sentido ascendente, también al ordenar por nombre. */
    public static final MunicipalityOrder BY_NAME = new MunicipalityOrder(Field.name, Direction.asc);

    public MunicipalityOrder {
        Objects.requireNonNull(field);
        Objects.requireNonNull(direction);
    }

    /** Convierte los parámetros de la consulta; los ausentes toman el orden inicial. */
    public static MunicipalityOrder of(String field, String direction) {
        return new MunicipalityOrder(field == null ? Field.code : field(field),
                direction == null ? Direction.asc : direction(direction));
    }

    private static Field field(String value) {
        try {
            return Field.valueOf(value);
        } catch (IllegalArgumentException exception) {
            throw new InvalidTerritory("La ordenación admite los campos code y name.");
        }
    }

    private static Direction direction(String value) {
        try {
            return Direction.valueOf(value);
        } catch (IllegalArgumentException exception) {
            throw new InvalidTerritory("El sentido de la ordenación es asc o desc.");
        }
    }
}
