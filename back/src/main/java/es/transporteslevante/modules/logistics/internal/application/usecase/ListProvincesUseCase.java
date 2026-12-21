package es.transporteslevante.modules.logistics.internal.application.usecase;

import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: listar las provincias, todas o las de una comunidad. Delega en
 * el servicio y delimita la transacción de solo lectura de la operación.
 */
@Component
@Transactional(readOnly = true)
public class ListProvincesUseCase {

    private final CatalogService catalog;

    public ListProvincesUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public List<ProvinceResponse> execute(String communityCode) {
        return catalog.provinces(communityCode);
    }
}
