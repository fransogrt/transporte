package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: consultar una provincia del catálogo. Delega en el servicio y
 * delimita la transacción de solo lectura de la operación.
 */
@Component
@Transactional(readOnly = true)
public class GetProvinceUseCase {

    private final CatalogService catalog;

    public GetProvinceUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public ProvinceResponse execute(String code) {
        return catalog.province(code);
    }
}
