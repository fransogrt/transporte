package es.transporteslevante.modules.logistics.internal.domain.service.impl;

import java.util.List;

import org.springframework.stereotype.Service;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityDetail;
import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceDetail;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.exception.CatalogException;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.DeletionStatus;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.MunicipalityRef;
import es.transporteslevante.modules.logistics.internal.domain.model.ref.ProvinceRef;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.value.MunicipalityOrder;
import es.transporteslevante.modules.logistics.internal.domain.service.CatalogService;
import es.transporteslevante.modules.logistics.internal.persistence.repository.CatalogRepository;
import es.transporteslevante.modules.logistics.internal.persistence.repository.view.MunicipalityListingView;

/**
 * Implementación de {@link CatalogService}: aplica las reglas del catálogo y es
 * la única clase de {@code domain/} que depende de la persistencia. No
 * delimita transacciones: las declara el caso de uso que la llama.
 * {@link #communityDetail} y {@link #provinceDetail} no tienen caso de uso, así
 * que corren con la transacción que aporte quien las llame.
 */
@Service
public class CatalogServiceImpl implements CatalogService {

    private final CatalogRepository catalog;

    public CatalogServiceImpl(CatalogRepository catalog) {
        this.catalog = catalog;
    }

    @Override
    public List<CommunityResponse> communities() {
        return catalog.communities();
    }

    @Override
    public CommunityResponse community(String code) {
        return catalog.communityListing(new CommunityCode(code).value()).orElseThrow(CatalogException::missing);
    }

    @Override
    public CommunityDetail communityDetail(String code) {
        return catalog.communityDetail(new CommunityCode(code)).orElseThrow(CatalogException::missing);
    }

    @Override
    public CommunityResponse createCommunity(String code, String name) {
        var community = new AutonomousCommunity(new CommunityCode(code), name);
        catalog.insertCommunity(community);
        // Una comunidad recién creada no tiene provincias: se puede eliminar.
        return new CommunityResponse(community.code().value(), community.name(), 0, true, null);
    }

    @Override
    public CommunityResponse renameCommunity(String code, String name) {
        var updated = catalog.lockCommunity(new CommunityCode(code)).orElseThrow(CatalogException::missing)
                .rename(name);
        catalog.renameCommunity(updated);
        return catalog.communityListing(updated.code().value()).orElseThrow(CatalogException::missing);
    }

    @Override
    public void deleteCommunity(String code) {
        requireDeleted(catalog.deleteCommunity(code));
    }

    @Override
    public List<ProvinceResponse> provinces(String communityCode) {
        return catalog.provinces(communityCode);
    }

    @Override
    public ProvinceResponse province(String code) {
        return catalog.provinceListing(new ProvinceCode(code).value()).orElseThrow(CatalogException::missing);
    }

    @Override
    public ProvinceResponse createProvince(String code, String name, String communityCode, long zoneId) {
        ProvinceCode identity = new ProvinceCode(code);
        identity.requirePeninsular();
        LogisticZone.validateId(zoneId);
        Province province = Province.create(identity, name, existingCommunity(communityIdentity(communityCode)),
                existingZone(zoneId));
        catalog.insertProvince(province);
        // Una provincia recién creada no tiene municipios ni capital.
        return new ProvinceResponse(province.code().value(), province.name(),
                province.community().code().value(), province.zone().id(), null, province.zone().center().code().value(),
                null, province.zone().name(), 0, true, null, null, province.zone().center().id());
    }

    @Override
    public ProvinceResponse updateProvince(String code, String name, String communityCode, Long zoneId,
                                           boolean updateCapital, String capitalCode, Long capitalId) {
        if (zoneId != null) {
            LogisticZone.validateId(zoneId);
        }
        Province current = catalog.lockProvince(new ProvinceCode(code)).orElseThrow(CatalogException::missing);
        CommunityCode community = communityCode == null ? null : communityIdentity(communityCode);
        MunicipalityCode capital = updateCapital ? (capitalCode == null ? null : new MunicipalityCode(capitalCode)) : null;
        // El orden fija qué error recibe el cliente: una capital de otra provincia se rechaza sin
        // consultar comunidad ni zona, y una capital propia que no existe se informa después de ellas.
        Province.requireCapitalOfThisProvince(current.code(), capital);
        requireAssignedCapitalKept(current, updateCapital, capital);
        Province updated = current.changeDetails(name == null ? current.name() : name,
                community == null ? current.community() : existingCommunity(community),
                zoneId == null ? current.zone() : existingZone(zoneId));
        if (capital != null) {
            updated = updated.changeCapital(existingCapital(capital, capitalId));
        }
        catalog.updateProvince(updated);
        return catalog.provinceListing(updated.code().value()).orElseThrow(CatalogException::missing);
    }

    @Override
    public void deleteProvince(String code) {
        requireDeleted(catalog.deleteProvince(code));
    }

    @Override
    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size,
                                           MunicipalityOrder order) {
        return catalog.municipalities(provinceCode, search, page, size, order);
    }

    @Override
    public ProvinceDetail provinceDetail(String code) {
        return catalog.provinceDetail(new ProvinceCode(code)).orElseThrow(CatalogException::missing);
    }

    @Override
    public List<MunicipalityResponse> provinceMunicipalities(String code) {
        ProvinceCode identity = new ProvinceCode(code);
        if (catalog.provinceRef(identity).isEmpty()) {
            throw CatalogException.missing();
        }
        return catalog.municipalitiesOfProvince(identity.value());
    }

    @Override
    public MunicipalityResponse municipality(String code, Long id) {
        return catalog.municipalityListing(new MunicipalityCode(code).value(), id).map(MunicipalityListingView::toResponse)
                .orElseThrow(CatalogException::missing);
    }

    @Override
    public MunicipalityResponse createMunicipality(String code, String name, String provinceCode) {
        var municipality = new Municipality(new MunicipalityCode(code), name, existingProvince(provinceCode), null);
        Long id = catalog.insertMunicipality(municipality);
        // Un municipio recién creado no es capital ni centro de zona.
        return new MunicipalityResponse(municipality.code().value(), municipality.name(),
                municipality.province().code().value(), true, null, false, id, false);
    }

    @Override
    public MunicipalityResponse updateMunicipality(String code, String name, String provinceCode, Long id) {
        var current = catalog.lockMunicipality(new MunicipalityCode(code), id).orElseThrow(CatalogException::missing);
        ProvinceRef destination = current.province();
        if (provinceCode != null && !provinceCode.equals(destination.code().value())) {
            var facts = catalog.municipalityListing(code, current.id()).orElseThrow(CatalogException::missing);
            if (facts.capitalOf() > 0 || facts.centerZoneName() != null) {
                throw CatalogException.conflict("No se puede cambiar de provincia: " + facts.status().blockedReason() + ".");
            }
            destination = existingProvince(provinceCode);
        }
        var updated = current.update(name, destination);
        catalog.updateMunicipality(updated);
        return municipality(updated.code().value(), current.id());
    }

    @Override
    public void deleteMunicipality(String code, boolean allowLastCapital, Long id) {
        MunicipalityCode identity = new MunicipalityCode(code);
        if (allowLastCapital) {
            deleteLastCapital(identity, id);
        } else {
            requireDeleted(catalog.deleteMunicipality(code, id));
        }
    }

    /**
     * Baja excepcional, pedida con confirmación expresa. Comprueba bajo bloqueo
     * que el municipio sigue siendo la última capital antes de retirarla. El
     * prefijo del código es su provincia (restricción de la base), así que se
     * bloquea primero la provincia, como hace {@code updateProvince}, y después
     * el municipio: con la provincia bloqueada ninguna petición
     * concurrente añade municipios ni cambia la capital, y con el municipio
     * bloqueado ninguna lo asigna como capital o como centro de zona. Si ya no
     * cumple las condiciones se aplican las reglas ordinarias.
     */
    private void deleteLastCapital(MunicipalityCode identity, Long id) {
        ProvinceCode province = new ProvinceCode(identity.value().substring(0, 2));
        catalog.lockProvince(province).orElseThrow(CatalogException::missing);
        var locked = catalog.lockMunicipality(identity, id).orElseThrow(CatalogException::missing);
        DeletionStatus status = catalog.municipalityListing(identity.value(), locked.id()).orElseThrow(CatalogException::missing)
                .status();
        if (!status.canDelete() && !status.lastCapital()) {
            throw CatalogException.conflict("El municipio no se puede eliminar: " + status.blockedReason() + ".");
        }
        if (status.lastCapital()) {
            // Se vuelca antes de la baja: la clave ajena de la capital exige este orden.
            catalog.clearCapital(province);
        }
        requireDeleted(catalog.deleteMunicipality(identity.value(), locked.id()));
    }

    @Override
    public List<LogisticZoneResponse> zones() {
        return catalog.zones().stream()
                .map(zone -> new LogisticZoneResponse(zone.id(), zone.name(), zone.center().code().value(),
                        zone.center().id()))
                .toList();
    }

    /**
     * Las referencias se resuelven con nombre consultando su existencia. El
     * territorio excluido se rechaza antes de consultarlo, para no confundir
     * «fuera de cobertura» con «no existe».
     */
    private CommunityCode communityIdentity(String code) {
        CommunityCode identity = new CommunityCode(code);
        identity.requirePeninsular();
        return identity;
    }

    private AutonomousCommunity existingCommunity(CommunityCode identity) {
        return catalog.community(identity)
                .orElseThrow(() -> CatalogException.invalid("La comunidad indicada no existe."));
    }

    private LogisticZone existingZone(long id) {
        return catalog.zone(id).orElseThrow(() -> CatalogException.invalid("La zona indicada no existe."));
    }

    private MunicipalityRef existingCapital(MunicipalityCode code, Long id) {
        return catalog.municipalityRef(code, id).orElseThrow(
                () -> CatalogException.invalid("La capital debe ser un municipio de la propia provincia."));
    }

    private ProvinceRef existingProvince(String code) {
        ProvinceCode identity = new ProvinceCode(code);
        identity.requirePeninsular();
        return catalog.provinceRef(identity).orElseThrow(() -> CatalogException.invalid(
                "El código del municipio debe empezar por el de su provincia existente."));
    }

    /**
     * Una capital asignada no se retira: solo se sustituye por otro municipio de
     * la provincia. Sin capital asignada, recibirla a nulo no cambia nada.
     */
    private static void requireAssignedCapitalKept(Province current, boolean updateCapital, MunicipalityCode capital) {
        if (updateCapital && capital == null && current.capital() != null) {
            throw CatalogException.invalid(
                    "Una capital asignada no se retira: sustitúyela por otro municipio de la provincia.");
        }
    }

    private static void requireDeleted(int affected) {
        if (affected == 0) {
            throw CatalogException.missing();
        }
    }
}
