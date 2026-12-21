package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: crear una comunidad. Delega en el servicio y delimita la
 * transacción de lectura y escritura de la operación.
 */
@Component
@Transactional
public class CreateCommunityUseCase {

    private final CatalogService catalog;

    public CreateCommunityUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public CommunityResponse execute(String code, String name) {
        return catalog.createCommunity(code, name);
    }
}
