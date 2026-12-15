package es.transporteslevante.modules.logistics.internal.persistence.repository;

import java.sql.Types;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.domain.dto.CommunityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityResponse;
import es.transporteslevante.modules.logistics.internal.domain.dto.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.domain.dto.ProvinceResponse;
import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.MunicipalityCode;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.ProvinceCode;
import es.transporteslevante.modules.logistics.internal.domain.model.LogisticZone;
import es.transporteslevante.modules.logistics.internal.domain.model.Municipality;
import es.transporteslevante.modules.logistics.internal.domain.model.Province;

@Repository
public class CatalogRepository {

    private static final String PROVINCE_SELECT = """
            SELECT p.code, p.name, p.community_code, p.zone_id, p.capital_code, z.center_code AS zone_center_code
            FROM provinces p JOIN logistic_zones z ON p.zone_id = z.id
            """;

    private final JdbcClient jdbc;

    public CatalogRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public List<CommunityResponse> communities() {
        return jdbc.sql("SELECT code, name FROM autonomous_communities ORDER BY code")
                .query(CommunityResponse.class).list();
    }

    public Optional<CommunityResponse> community(String code) {
        return jdbc.sql("SELECT code, name FROM autonomous_communities WHERE code = :code")
                .param("code", code).query(CommunityResponse.class).optional();
    }

    public Optional<AutonomousCommunity> lockCommunity(CommunityCode code) {
        return jdbc.sql("SELECT name FROM autonomous_communities WHERE code = :code FOR UPDATE")
                .param("code", code.value()).query(String.class).optional()
                .map(name -> new AutonomousCommunity(code, name));
    }

    public void insertCommunity(AutonomousCommunity community) {
        jdbc.sql("INSERT INTO autonomous_communities (code, name) VALUES (:code, :name)")
                .param("code", community.code().value()).param("name", community.name()).update();
    }

    public void renameCommunity(AutonomousCommunity community) {
        jdbc.sql("UPDATE autonomous_communities SET name = :name WHERE code = :code")
                .param("code", community.code().value()).param("name", community.name()).update();
    }

    public int deleteCommunity(String code) {
        return jdbc.sql("DELETE FROM autonomous_communities WHERE code = :code").param("code", code).update();
    }

    public List<ProvinceResponse> provinces(String communityCode) {
        return jdbc.sql(PROVINCE_SELECT + """
                WHERE (:community IS NULL OR p.community_code = :community)
                ORDER BY p.code
                """).param("community", communityCode, Types.VARCHAR).query(ProvinceResponse.class).list();
    }

    public Optional<ProvinceResponse> province(String code) {
        return jdbc.sql(PROVINCE_SELECT + "WHERE p.code = :code")
                .param("code", code).query(ProvinceResponse.class).optional();
    }

    public Optional<Province> lockProvince(ProvinceCode code) {
        return jdbc.sql("""
                SELECT name, community_code, zone_id, capital_code
                FROM provinces WHERE code = :code FOR UPDATE
                """).param("code", code.value()).query((row, index) -> {
                    String capital = row.getString("capital_code");
                    return new Province(code, row.getString("name"),
                            new CommunityCode(row.getString("community_code")), row.getLong("zone_id"),
                            capital == null ? null : new MunicipalityCode(capital));
                }).optional();
    }

    public void insertProvince(Province province) {
        jdbc.sql("""
                INSERT INTO provinces (code, name, community_code, zone_id, capital_code)
                VALUES (:code, :name, :community, :zone, :capital)
                """).param("code", province.code().value()).param("name", province.name())
                .param("community", province.communityCode().value()).param("zone", province.zoneId())
                .param("capital", capitalValue(province), Types.VARCHAR).update();
    }

    public void updateProvince(Province province) {
        jdbc.sql("""
                UPDATE provinces SET name = :name, community_code = :community,
                    zone_id = :zone, capital_code = :capital
                WHERE code = :code
                """).param("code", province.code().value()).param("name", province.name())
                .param("community", province.communityCode().value()).param("zone", province.zoneId())
                .param("capital", capitalValue(province), Types.VARCHAR).update();
    }

    private static String capitalValue(Province province) {
        return province.capitalCode() == null ? null : province.capitalCode().value();
    }

    public int deleteProvince(String code) {
        return jdbc.sql("DELETE FROM provinces WHERE code = :code").param("code", code).update();
    }

    public List<MunicipalityResponse> provinceMunicipalities(String provinceCode) {
        return jdbc.sql("""
                SELECT code, name, province_code FROM municipalities
                WHERE province_code = :province ORDER BY code
                """).param("province", provinceCode).query(MunicipalityResponse.class).list();
    }

    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size) {
        String filter = """
                FROM municipalities
                WHERE (:province IS NULL OR province_code = :province)
                    AND (:search IS NULL OR LOCATE(:search, name) > 0
                        OR LOCATE(:search, CONVERT(code USING utf8mb4)) > 0)
                """;
        Long total = municipalityQuery("SELECT COUNT(*) " + filter, provinceCode, search)
                .query(Long.class).single();
        List<MunicipalityResponse> items = municipalityQuery("SELECT code, name, province_code " + filter
                + "ORDER BY code LIMIT :size OFFSET :offset", provinceCode, search)
                .param("size", size).param("offset", (long) page * size).query(MunicipalityResponse.class).list();
        return new MunicipalityPage(items, page, size, total);
    }

    private JdbcClient.StatementSpec municipalityQuery(String sql, String provinceCode, String search) {
        return jdbc.sql(sql).param("province", provinceCode, Types.VARCHAR).param("search", search, Types.VARCHAR);
    }

    public Optional<MunicipalityResponse> municipality(String code) {
        return jdbc.sql("SELECT code, name, province_code FROM municipalities WHERE code = :code")
                .param("code", code).query(MunicipalityResponse.class).optional();
    }

    public Optional<Municipality> lockMunicipality(MunicipalityCode code) {
        return jdbc.sql("SELECT name, province_code FROM municipalities WHERE code = :code FOR UPDATE")
                .param("code", code.value()).query((row, index) ->
                    new Municipality(code, row.getString("name"),
                            new ProvinceCode(row.getString("province_code")))).optional();
    }

    public void insertMunicipality(Municipality municipality) {
        jdbc.sql("INSERT INTO municipalities (code, name, province_code) VALUES (:code, :name, :province)")
                .param("code", municipality.code().value()).param("name", municipality.name())
                .param("province", municipality.provinceCode().value()).update();
    }

    public void renameMunicipality(Municipality municipality) {
        jdbc.sql("UPDATE municipalities SET name = :name WHERE code = :code")
                .param("code", municipality.code().value()).param("name", municipality.name()).update();
    }

    public int deleteMunicipality(String code) {
        return jdbc.sql("DELETE FROM municipalities WHERE code = :code").param("code", code).update();
    }

    public List<LogisticZone> zones() {
        return jdbc.sql("SELECT id, name, center_code FROM logistic_zones ORDER BY id")
                .query((row, index) -> new LogisticZone(row.getLong("id"), row.getString("name"),
                        new MunicipalityCode(row.getString("center_code")))).list();
    }

    public boolean zoneExists(long id) {
        return jdbc.sql("SELECT id FROM logistic_zones WHERE id = :id")
                .param("id", id).query(Long.class).optional().isPresent();
    }
}
