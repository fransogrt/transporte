package es.transporteslevante.modules.logistics.internal.application.usecase;

import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: listar las zonas logísticas. Delega en el servicio y delimita la
 * transacción de solo lectura de la operación.
 */
@Component
@Transactional(readOnly = true)
public class ListZonesUseCase {

    private final CatalogService catalog;

    public ListZonesUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public List<LogisticZoneResponse> execute() {
        return catalog.zones();
    }
}
