package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: listar una página de municipios del mantenimiento, con la
 * búsqueda y la ordenación indicadas. Delega en el servicio y delimita la
 * transacción de solo lectura de la operación.
 */
@Component
@Transactional(readOnly = true)
public class ListMunicipalitiesUseCase {

    private final CatalogService catalog;

    public ListMunicipalitiesUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public MunicipalityPage execute(String provinceCode, String search, int page, int size,
                                    MunicipalityOrder order) {
        return catalog.municipalities(provinceCode, search, page, size, order);
    }
}
