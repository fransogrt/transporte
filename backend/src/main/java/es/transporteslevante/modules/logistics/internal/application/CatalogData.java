package es.transporteslevante.modules.logistics.internal.application;

import java.util.List;

public final class CatalogData {

    private CatalogData() {
    }

    public record CommunityResponse(String code, String name) {
    }

    public record ProvinceResponse(String code, String name, String communityCode, long zoneId,
                           String capitalCode, String zoneCenterCode) {
    }

    public record MunicipalityResponse(String code, String name, String provinceCode) {
    }

    public record LogisticZoneResponse(long id, String name, String centerCode) {
    }

    public record MunicipalityPage(List<MunicipalityResponse> items, int page, int size, long totalElements) {
    }
}
