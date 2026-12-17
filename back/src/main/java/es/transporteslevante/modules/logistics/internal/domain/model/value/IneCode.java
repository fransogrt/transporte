package es.transporteslevante.modules.logistics.internal.domain.model.value;

import java.util.Set;
import java.util.regex.Pattern;

import es.transporteslevante.modules.logistics.internal.domain.exception.InvalidTerritory;

public final class IneCode {

    private static final Pattern TERRITORIAL = Pattern.compile("[0-9]{2}");
    private static final Pattern MUNICIPAL = Pattern.compile("[0-9]{5}");
    private static final Set<String> EXCLUDED_COMMUNITIES = Set.of("04", "05", "18", "19");
    private static final Set<String> EXCLUDED_PROVINCES = Set.of("07", "35", "38", "51", "52");

    private IneCode() {
    }

    public record CommunityCode(String value) {

        public CommunityCode {
            validateTerritorial(value);
        }

        public void requirePeninsular() {
            IneCode.requirePeninsular(value, EXCLUDED_COMMUNITIES);
        }
    }

    public record ProvinceCode(String value) {

        public ProvinceCode {
            validateTerritorial(value);
        }

        public void requirePeninsular() {
            IneCode.requirePeninsular(value, EXCLUDED_PROVINCES);
        }
    }

    public record MunicipalityCode(String value) {

        public MunicipalityCode {
            requireFormat(value, MUNICIPAL, 5);
        }

        public void requirePeninsular() {
            new ProvinceCode(value.substring(0, 2)).requirePeninsular();
        }

        public boolean belongsTo(ProvinceCode province) {
            return value.startsWith(province.value());
        }
    }

    public static String validateTerritorial(String value) {
        requireFormat(value, TERRITORIAL, 2);
        return value;
    }

    private static void requireFormat(String value, Pattern format, int length) {
        if (value == null || !format.matcher(value).matches()) {
            throw new InvalidTerritory("El código debe ser un texto de " + length + " dígitos.");
        }
    }

    private static void requirePeninsular(String code, Set<String> excludedCodes) {
        if (excludedCodes.contains(code)) {
            throw new InvalidTerritory("El territorio queda fuera de la cobertura peninsular.");
        }
    }
}
