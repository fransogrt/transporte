package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: consultar un municipio del catálogo. Delega en el servicio y
 * delimita la transacción de solo lectura de la operación.
 */
@Component
@Transactional(readOnly = true)
public class GetMunicipalityUseCase {

    private final CatalogService catalog;

    public GetMunicipalityUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public MunicipalityResponse execute(String code, Long id) {
        return catalog.municipality(code, id);
    }
}
