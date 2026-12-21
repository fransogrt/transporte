package es.transporteslevante.modules.logistics.internal.application.usecase;

import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: listar las comunidades del catálogo. Delega en el servicio y
 * delimita la transacción de solo lectura de la operación.
 */
@Component
@Transactional(readOnly = true)
public class ListCommunitiesUseCase {

    private final CatalogService catalog;

    public ListCommunitiesUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public List<CommunityResponse> execute() {
        return catalog.communities();
    }
}
