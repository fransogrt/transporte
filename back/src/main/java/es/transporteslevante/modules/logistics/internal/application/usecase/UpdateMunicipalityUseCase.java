package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: editar el nombre o la provincia de un municipio. Delimita la
 * transacción de lectura y escritura de la operación.
 */
@Component
@Transactional
public class UpdateMunicipalityUseCase {

    private final CatalogService catalog;

    public UpdateMunicipalityUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public MunicipalityResponse execute(String code, String name, String provinceCode, Long id) {
        return catalog.updateMunicipality(code, name, provinceCode, id);
    }
}
