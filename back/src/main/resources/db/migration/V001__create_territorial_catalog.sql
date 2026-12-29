CREATE TABLE autonomous_communities (
    code VARCHAR(2) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    CONSTRAINT ck_community_code CHECK (code REGEXP '^[0-9]{2}$' AND code NOT IN ('04', '05', '18', '19'))
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- zone_id admite NULL solo durante la carga: provincias, zonas y municipios se
-- referencian en ciclo, así que las zonas se crean después de las provincias y
-- V003 hace la columna NOT NULL una vez asignadas.
CREATE TABLE provinces (
    code VARCHAR(2) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    community_code VARCHAR(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    zone_id BIGINT,
    capital_id BIGINT,
    CONSTRAINT ck_province_code CHECK (code REGEXP '^[0-9]{2}$' AND code NOT IN ('07', '35', '38', '51', '52')),
    CONSTRAINT fk_province_community FOREIGN KEY (community_code) REFERENCES autonomous_communities (code)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- El INE no identifica una fila: dos municipios pueden compartirlo después de
-- un traslado. La identidad es id, y las capitales y los centros la referencian.
CREATE TABLE municipalities (
    id BIGINT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(5) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    name VARCHAR(200) NOT NULL,
    province_code VARCHAR(2) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    CONSTRAINT ck_municipality_code CHECK (code REGEXP '^[0-9]{5}$' AND LEFT(code, 2) = province_code),
    -- Destino de la clave ajena compuesta de la capital: debe existir aunque id ya sea única.
    UNIQUE (id, province_code),
    CONSTRAINT fk_municipality_province FOREIGN KEY (province_code) REFERENCES provinces (code),
    INDEX ix_municipality_code (code)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE logistic_zones (
    id BIGINT PRIMARY KEY,
    name VARCHAR(200) NOT NULL UNIQUE,
    center_id BIGINT NOT NULL UNIQUE,
    CONSTRAINT fk_zone_center FOREIGN KEY (center_id) REFERENCES municipalities (id)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE provinces
    ADD CONSTRAINT fk_province_zone FOREIGN KEY (zone_id) REFERENCES logistic_zones (id),
    ADD CONSTRAINT fk_province_capital FOREIGN KEY (capital_id, code)
        REFERENCES municipalities (id, province_code);
