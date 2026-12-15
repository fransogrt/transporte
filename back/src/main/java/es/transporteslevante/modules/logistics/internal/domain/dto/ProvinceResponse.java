package es.transporteslevante.modules.logistics.internal.domain.dto;

public record ProvinceResponse(String code, String name, String communityCode, long zoneId,
                               String capitalCode, String zoneCenterCode) {
}
