package es.transporteslevante.modules.logistics.internal.persistence;

import java.sql.Types;
import java.util.List;
import java.util.Optional;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

import es.transporteslevante.modules.logistics.internal.application.CatalogData.Community;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.LogisticZone;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.Municipality;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.MunicipalityPage;
import es.transporteslevante.modules.logistics.internal.application.CatalogData.Province;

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

    public List<Community> communities() {
        return jdbc.sql("SELECT code, name FROM autonomous_communities ORDER BY code")
                .query(Community.class).list();
    }

    public Optional<Community> community(String code) {
        return jdbc.sql("SELECT code, name FROM autonomous_communities WHERE code = :code")
                .param("code", code).query(Community.class).optional();
    }

    public void insertCommunity(String code, String name) {
        jdbc.sql("INSERT INTO autonomous_communities (code, name) VALUES (:code, :name)")
                .param("code", code).param("name", name).update();
    }

    public int renameCommunity(String code, String name) {
        return jdbc.sql("UPDATE autonomous_communities SET name = :name WHERE code = :code")
                .param("code", code).param("name", name).update();
    }

    public int deleteCommunity(String code) {
        return jdbc.sql("DELETE FROM autonomous_communities WHERE code = :code").param("code", code).update();
    }

    public List<Province> provinces(String communityCode) {
        return jdbc.sql(PROVINCE_SELECT + """
                WHERE (:community IS NULL OR p.community_code = :community)
                ORDER BY p.code
                """).param("community", communityCode, Types.VARCHAR).query(Province.class).list();
    }

    public Optional<Province> province(String code) {
        return jdbc.sql(PROVINCE_SELECT + "WHERE p.code = :code")
                .param("code", code).query(Province.class).optional();
    }

    public Optional<Province> lockProvince(String code) {
        return jdbc.sql("""
                SELECT code, name, community_code, zone_id, capital_code, NULL AS zone_center_code
                FROM provinces WHERE code = :code FOR UPDATE
                """).param("code", code).query(Province.class).optional();
    }

    public void insertProvince(String code, String name, String communityCode, long zoneId) {
        jdbc.sql("""
                INSERT INTO provinces (code, name, community_code, zone_id)
                VALUES (:code, :name, :community, :zone)
                """).param("code", code).param("name", name)
                .param("community", communityCode).param("zone", zoneId).update();
    }

    public void updateProvince(String code, String name, String communityCode, long zoneId, String capitalCode) {
        jdbc.sql("""
                UPDATE provinces SET name = :name, community_code = :community,
                    zone_id = :zone, capital_code = :capital
                WHERE code = :code
                """).param("code", code).param("name", name).param("community", communityCode)
                .param("zone", zoneId).param("capital", capitalCode, Types.VARCHAR).update();
    }

    public int deleteProvince(String code) {
        return jdbc.sql("DELETE FROM provinces WHERE code = :code").param("code", code).update();
    }

    public MunicipalityPage municipalities(String provinceCode, String search, int page, int size) {
        String filter = """
                FROM municipalities
                WHERE (:province IS NULL OR province_code = :province)
                    AND (:search IS NULL OR LOCATE(:search, name) > 0 OR LOCATE(:search, code) > 0)
                """;
        Long total = municipalityQuery("SELECT COUNT(*) " + filter, provinceCode, search)
                .query(Long.class).single();
        List<Municipality> items = municipalityQuery("SELECT code, name, province_code " + filter
                + "ORDER BY code LIMIT :size OFFSET :offset", provinceCode, search)
                .param("size", size).param("offset", (long) page * size).query(Municipality.class).list();
        return new MunicipalityPage(items, page, size, total);
    }

    private JdbcClient.StatementSpec municipalityQuery(String sql, String provinceCode, String search) {
        return jdbc.sql(sql).param("province", provinceCode, Types.VARCHAR).param("search", search, Types.VARCHAR);
    }

    public Optional<Municipality> municipality(String code) {
        return jdbc.sql("SELECT code, name, province_code FROM municipalities WHERE code = :code")
                .param("code", code).query(Municipality.class).optional();
    }

    public void insertMunicipality(String code, String name, String provinceCode) {
        jdbc.sql("INSERT INTO municipalities (code, name, province_code) VALUES (:code, :name, :province)")
                .param("code", code).param("name", name).param("province", provinceCode).update();
    }

    public int renameMunicipality(String code, String name) {
        return jdbc.sql("UPDATE municipalities SET name = :name WHERE code = :code")
                .param("code", code).param("name", name).update();
    }

    public int deleteMunicipality(String code) {
        return jdbc.sql("DELETE FROM municipalities WHERE code = :code").param("code", code).update();
    }

    public List<LogisticZone> zones() {
        return jdbc.sql("SELECT id, name, center_code FROM logistic_zones ORDER BY id")
                .query(LogisticZone.class).list();
    }

    public boolean zoneExists(long id) {
        return jdbc.sql("SELECT id FROM logistic_zones WHERE id = :id")
                .param("id", id).query(Long.class).optional().isPresent();
    }
}
