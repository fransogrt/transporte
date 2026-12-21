package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: eliminar un municipio. Con {@code allowLastCapital} la baja es
 * excepcional: el servicio retira la capital y elimina el último municipio de la
 * provincia dentro de esta misma transacción de lectura y escritura.
 */
@Component
@Transactional
public class DeleteMunicipalityUseCase {

    private final CatalogService catalog;

    public DeleteMunicipalityUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public void execute(String code, boolean allowLastCapital, Long id) {
        catalog.deleteMunicipality(code, allowLastCapital, id);
    }
}
