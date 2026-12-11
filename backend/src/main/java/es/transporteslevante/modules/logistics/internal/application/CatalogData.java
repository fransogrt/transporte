package es.transporteslevante.modules.logistics.internal.application;

import java.util.List;

public final class CatalogData {

    private CatalogData() {
    }

    public record Community(String code, String name) {
    }

    public record Province(String code, String name, String communityCode, long zoneId,
                           String capitalCode, String zoneCenterCode) {
    }

    public record Municipality(String code, String name, String provinceCode) {
    }

    public record LogisticZone(long id, String name, String centerCode) {
    }

    public record MunicipalityPage(List<Municipality> items, int page, int size, long totalElements) {
    }
}
