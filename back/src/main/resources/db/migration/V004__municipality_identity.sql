-- Resolver las referencias mientras el INE todavía identifica una única fila.
ALTER TABLE municipalities ADD id BIGINT NOT NULL AUTO_INCREMENT UNIQUE;
ALTER TABLE provinces ADD capital_id BIGINT;
ALTER TABLE logistic_zones ADD center_id BIGINT;
UPDATE provinces p JOIN municipalities m ON m.code = p.capital_code SET p.capital_id = m.id;
UPDATE logistic_zones z JOIN municipalities m ON m.code = z.center_code SET z.center_id = m.id;

ALTER TABLE provinces DROP FOREIGN KEY fk_province_capital, DROP COLUMN capital_code;
ALTER TABLE logistic_zones DROP FOREIGN KEY fk_zone_center, DROP COLUMN center_code;
ALTER TABLE municipalities
    DROP PRIMARY KEY, ADD PRIMARY KEY (id), DROP INDEX id,
    DROP INDEX uq_municipality_code_province,
    ADD INDEX ix_municipality_code (code),
    ADD UNIQUE (id, province_code);
ALTER TABLE provinces ADD CONSTRAINT fk_province_capital
    FOREIGN KEY (capital_id, code) REFERENCES municipalities (id, province_code);
ALTER TABLE logistic_zones MODIFY center_id BIGINT NOT NULL UNIQUE,
    ADD CONSTRAINT fk_zone_center FOREIGN KEY (center_id) REFERENCES municipalities (id);
