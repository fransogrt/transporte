package es.transporteslevante.modules.logistics.internal.controller;

import java.net.URI;
import java.util.List;
import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import es.transporteslevante.modules.logistics.internal.controller.dto.CatalogRequest;
import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.LogisticZoneResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.application.usecase.CreateCommunityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.CreateMunicipalityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.CreateProvinceUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.DeleteCommunityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.DeleteMunicipalityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.DeleteProvinceUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.GetCommunityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.GetMunicipalityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.GetProvinceUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.ListCommunitiesUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.ListMunicipalitiesUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.ListProvinceMunicipalitiesUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.ListProvincesUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.ListZonesUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.RenameCommunityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.UpdateMunicipalityUseCase;
import es.transporteslevante.modules.logistics.internal.application.usecase.UpdateProvinceUseCase;

/**
 * Adaptación HTTP del catálogo territorial: valida la entrada, llama al caso
 * de uso de cada operación y construye la respuesta. No delimita
 * transacciones: las declara cada caso de uso.
 */
@RestController
@RequestMapping("/api")
public class CatalogController {

    private final ListCommunitiesUseCase listCommunities;
    private final GetCommunityUseCase getCommunity;
    private final CreateCommunityUseCase createCommunity;
    private final RenameCommunityUseCase renameCommunity;
    private final DeleteCommunityUseCase deleteCommunity;
    private final ListProvincesUseCase listProvinces;
    private final GetProvinceUseCase getProvince;
    private final ListProvinceMunicipalitiesUseCase listProvinceMunicipalities;
    private final CreateProvinceUseCase createProvince;
    private final UpdateProvinceUseCase updateProvince;
    private final DeleteProvinceUseCase deleteProvince;
    private final ListMunicipalitiesUseCase listMunicipalities;
    private final GetMunicipalityUseCase getMunicipality;
    private final CreateMunicipalityUseCase createMunicipality;
    private final UpdateMunicipalityUseCase updateMunicipality;
    private final DeleteMunicipalityUseCase deleteMunicipality;
    private final ListZonesUseCase listZones;

    public CatalogController(ListCommunitiesUseCase listCommunities, GetCommunityUseCase getCommunity,
                             CreateCommunityUseCase createCommunity, RenameCommunityUseCase renameCommunity,
                             DeleteCommunityUseCase deleteCommunity, ListProvincesUseCase listProvinces,
                             GetProvinceUseCase getProvince, ListProvinceMunicipalitiesUseCase listProvinceMunicipalities,
                             CreateProvinceUseCase createProvince, UpdateProvinceUseCase updateProvince,
                             DeleteProvinceUseCase deleteProvince, ListMunicipalitiesUseCase listMunicipalities,
                             GetMunicipalityUseCase getMunicipality, CreateMunicipalityUseCase createMunicipality,
                             UpdateMunicipalityUseCase updateMunicipality, DeleteMunicipalityUseCase deleteMunicipality,
                             ListZonesUseCase listZones) {
        this.listCommunities = listCommunities;
        this.getCommunity = getCommunity;
        this.createCommunity = createCommunity;
        this.renameCommunity = renameCommunity;
        this.deleteCommunity = deleteCommunity;
        this.listProvinces = listProvinces;
        this.getProvince = getProvince;
        this.listProvinceMunicipalities = listProvinceMunicipalities;
        this.createProvince = createProvince;
        this.updateProvince = updateProvince;
        this.deleteProvince = deleteProvince;
        this.listMunicipalities = listMunicipalities;
        this.getMunicipality = getMunicipality;
        this.createMunicipality = createMunicipality;
        this.updateMunicipality = updateMunicipality;
        this.deleteMunicipality = deleteMunicipality;
        this.listZones = listZones;
    }

    @GetMapping("/communities")
    public List<CommunityResponse> communities() {
        return listCommunities.execute();
    }

    @GetMapping("/communities/{code}")
    public CommunityResponse community(@PathVariable String code) {
        return getCommunity.execute(CatalogRequest.territorialCode(code));
    }

    @PostMapping("/communities")
    public ResponseEntity<CommunityResponse> createCommunity(@RequestBody Map<String, Object> input) {
        CatalogRequest.checkFields(input, "code", "name");
        CommunityResponse community = createCommunity.execute(
                CatalogRequest.territorialCode(input.get("code")), CatalogRequest.name(input.get("name")));
        return created(community.code(), community);
    }

    @PatchMapping("/communities/{code}")
    public CommunityResponse renameCommunity(@PathVariable String code, @RequestBody Map<String, Object> input) {
        CatalogRequest.checkFields(input, "name");
        return renameCommunity.execute(CatalogRequest.territorialCode(code), CatalogRequest.name(input.get("name")));
    }

    @DeleteMapping("/communities/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteCommunity(@PathVariable String code) {
        deleteCommunity.execute(CatalogRequest.territorialCode(code));
    }

    @GetMapping("/provinces")
    public List<ProvinceResponse> provinces(@RequestParam(required = false) String communityCode) {
        return listProvinces.execute(communityCode == null ? null : CatalogRequest.territorialCode(communityCode));
    }

    @GetMapping("/provinces/{code}")
    public ProvinceResponse province(@PathVariable String code) {
        return getProvince.execute(CatalogRequest.territorialCode(code));
    }

    @GetMapping("/provinces/{code}/municipalities")
    public List<MunicipalityResponse> provinceMunicipalities(@PathVariable String code) {
        return listProvinceMunicipalities.execute(CatalogRequest.territorialCode(code));
    }

    @PostMapping("/provinces")
    public ResponseEntity<ProvinceResponse> createProvince(@RequestBody Map<String, Object> input) {
        CatalogRequest.checkFields(input, "code", "name", "communityCode", "zoneId");
        ProvinceResponse province = createProvince.execute(CatalogRequest.territorialCode(input.get("code")),
                CatalogRequest.name(input.get("name")), CatalogRequest.territorialCode(input.get("communityCode")),
                CatalogRequest.zoneId(input.get("zoneId")));
        return created(province.code(), province);
    }

    @PatchMapping("/provinces/{code}")
    public ProvinceResponse updateProvince(@PathVariable String code, @RequestBody Map<String, Object> input) {
        CatalogRequest.checkFields(input, "name", "communityCode", "zoneId", "capitalCode", "capitalId");
        String name = input.containsKey("name") ? CatalogRequest.name(input.get("name")) : null;
        String community = input.containsKey("communityCode")
                ? CatalogRequest.territorialCode(input.get("communityCode")) : null;
        Long zone = input.containsKey("zoneId") ? CatalogRequest.zoneId(input.get("zoneId")) : null;
        Object capital = input.get("capitalCode");
        return updateProvince.execute(CatalogRequest.territorialCode(code), name, community, zone,
                input.containsKey("capitalCode"), capital == null ? null : CatalogRequest.municipalityCode(capital),
                CatalogRequest.capitalId(input));
    }

    @DeleteMapping("/provinces/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteProvince(@PathVariable String code) {
        deleteProvince.execute(CatalogRequest.territorialCode(code));
    }

    @GetMapping("/municipalities")
    public MunicipalityPage municipalities(@RequestParam(required = false) String provinceCode,
                                           @RequestParam(required = false) String search,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "25") int size,
                                           @RequestParam(defaultValue = "code") String sort,
                                           @RequestParam(defaultValue = "asc") String order) {
        CatalogRequest.checkSearch(search, page, size);
        String province = provinceCode == null ? null : CatalogRequest.territorialCode(provinceCode);
        return listMunicipalities.execute(province, search == null ? null : search.strip(), page, size,
                CatalogRequest.municipalityOrder(sort, order));
    }

    @GetMapping("/municipalities/{code}")
    public MunicipalityResponse municipality(@PathVariable String code, @RequestParam(required = false) Long id) {
        return getMunicipality.execute(CatalogRequest.municipalityCode(code), id == null ? null : CatalogRequest.municipalityId(id));
    }

    @PostMapping("/municipalities")
    public ResponseEntity<MunicipalityResponse> createMunicipality(@RequestBody Map<String, Object> input) {
        CatalogRequest.checkFields(input, "code", "name", "provinceCode");
        MunicipalityResponse municipality = createMunicipality.execute(
                CatalogRequest.municipalityCode(input.get("code")), CatalogRequest.name(input.get("name")),
                CatalogRequest.territorialCode(input.get("provinceCode")));
        return created(municipality.code(), municipality);
    }

    @PatchMapping("/municipalities/{code}")
    public MunicipalityResponse updateMunicipality(@PathVariable String code, @RequestParam(required = false) Long id,
                                                   @RequestBody Map<String, Object> input) {
        CatalogRequest.checkFields(input, "name", "provinceCode");
        return updateMunicipality.execute(CatalogRequest.municipalityCode(code),
                input.containsKey("name") ? CatalogRequest.name(input.get("name")) : null,
                input.containsKey("provinceCode") ? CatalogRequest.territorialCode(input.get("provinceCode")) : null,
                id == null ? null : CatalogRequest.municipalityId(id));
    }

    @DeleteMapping("/municipalities/{code}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteMunicipality(@PathVariable String code, @RequestParam(required = false) Long id,
                                   @RequestParam(defaultValue = "false") boolean allowLastCapital) {
        deleteMunicipality.execute(CatalogRequest.municipalityCode(code), allowLastCapital,
                id == null ? null : CatalogRequest.municipalityId(id));
    }

    @GetMapping("/logistic-zones")
    public List<LogisticZoneResponse> zones() {
        return listZones.execute();
    }

    private static <T> ResponseEntity<T> created(String code, T body) {
        URI location = ServletUriComponentsBuilder.fromCurrentRequestUri()
                .path("/{code}").buildAndExpand(code).toUri();
        return ResponseEntity.created(location).body(body);
    }
}
