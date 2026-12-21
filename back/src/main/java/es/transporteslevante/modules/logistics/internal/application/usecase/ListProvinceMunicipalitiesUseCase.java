package es.transporteslevante.modules.logistics.internal.application.usecase;

import java.util.List;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: obtener todos los municipios de una provincia, sin paginar, para
 * el selector. Delega en el servicio y delimita la transacción de solo lectura
 * de la operación.
 */
@Component
@Transactional(readOnly = true)
public class ListProvinceMunicipalitiesUseCase {

    private final CatalogService catalog;

    public ListProvinceMunicipalitiesUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public List<MunicipalityResponse> execute(String code) {
        return catalog.provinceMunicipalities(code);
    }
}
