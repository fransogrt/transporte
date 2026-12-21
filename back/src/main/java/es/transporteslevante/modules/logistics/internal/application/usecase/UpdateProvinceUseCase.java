package es.transporteslevante.modules.logistics.internal.application.usecase;

import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;

/**
 * Caso de uso: editar los campos indicados de una provincia. Delega en el
 * servicio, que decide qué campos cambian, y delimita la transacción de lectura
 * y escritura de la operación.
 */
@Component
@Transactional
public class UpdateProvinceUseCase {

    private final CatalogService catalog;

    public UpdateProvinceUseCase(CatalogService catalog) {
        this.catalog = catalog;
    }

    public ProvinceResponse execute(String code, String name, String communityCode, Long zoneId,
                                     boolean updateCapital, String capitalCode, Long capitalId) {
        return catalog.updateProvince(code, name, communityCode, zoneId, updateCapital, capitalCode, capitalId);
    }
}
