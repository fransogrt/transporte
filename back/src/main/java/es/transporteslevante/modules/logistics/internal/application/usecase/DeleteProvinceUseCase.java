package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: eliminar una provincia. Delega en el servicio y delimita la
 * transacción de lectura y escritura de la operación.
 */
@Component
@Transactional
public class DeleteProvinceUseCase {

    private final CatalogService catalog;

    public DeleteProvinceUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public void execute(String code) {
        catalog.deleteProvince(code);
    }
}
