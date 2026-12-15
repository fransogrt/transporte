package es.transporteslevante.modules.logistics.internal.domain.dto;

import java.util.List;

public record MunicipalityPage(List<MunicipalityResponse> items, int page, int size, long totalElements) {
}
