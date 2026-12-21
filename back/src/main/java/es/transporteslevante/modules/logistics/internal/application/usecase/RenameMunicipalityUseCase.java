package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: renombrar un municipio. Delega en el servicio y delimita la
 * transacción de lectura y escritura de la operación.
 */
@Component
@Transactional
public class RenameMunicipalityUseCase {

    private final CatalogService catalog;

    public RenameMunicipalityUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public MunicipalityResponse execute(String code, String name) {
        return catalog.renameMunicipality(code, name);
    }
}
