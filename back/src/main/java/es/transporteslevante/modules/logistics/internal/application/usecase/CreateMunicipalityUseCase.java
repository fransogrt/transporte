package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: crear un municipio. Delega en el servicio y delimita la
 * transacción de lectura y escritura de la operación.
 */
@Component
@Transactional
public class CreateMunicipalityUseCase {

    private final CatalogService catalog;

    public CreateMunicipalityUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public MunicipalityResponse execute(String code, String name, String provinceCode) {
        return catalog.createMunicipality(code, name, provinceCode);
    }
}
