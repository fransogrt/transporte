package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: consultar una comunidad del catálogo. Delega en el servicio y
 * delimita la transacción de solo lectura de la operación.
 */
@Component
@Transactional(readOnly = true)
public class GetCommunityUseCase {

    private final CatalogService catalog;

    public GetCommunityUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public CommunityResponse execute(String code) {
        return catalog.community(code);
    }
}
