package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: crear una provincia. Delega en el servicio y delimita la
 * transacción de lectura y escritura de la operación.
 */
@Component
@Transactional
public class CreateProvinceUseCase {

    private final CatalogService catalog;

    public CreateProvinceUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public ProvinceResponse execute(String code, String name, String communityCode, long zoneId) {
        return catalog.createProvince(code, name, communityCode, zoneId);
    }
}
