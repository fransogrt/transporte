---
description: Migración del catálogo territorial a JPA con entidades separadas del dominio y consultas de detalle por nivel.
sources:
  - resource: /agents_wiki/backend/ADR.md
  - resource: /agents_wiki/dominio/geografia-y-rutas.md
  - resource: /back/openapi/territorial-catalog.yaml
  - resource: /back/src/main/resources/db/migration/V001__create_territorial_catalog.sql
---

# Migrar el catálogo territorial a JPA

**Estado:** APPROVED · [Issue 80](https://github.com/fransogrt/transporte/issues/80) · `feature/catalogo-jpa`

**Aprobación previa:** ninguna

## Intención y contexto

Representar las relaciones de logística mediante objetos y permitir navegar
comunidad → provincias → municipios sin cargar el árbol completo al abrir
una tabla. `back/pom.xml` ya incluye Spring Data JPA, pero `CatalogRepository`
usa `JdbcClient` según el ADR-08. Flyway administra el esquema de MariaDB.
El contrato OpenAPI y las transacciones de `CatalogServiceImpl` se conservan.

## Decisiones aprobadas y ejecución

1. **D1 · JPA separado del dominio.** Sustituir el acceso JDBC del catálogo
   por JPA. Por petición expresa, situar `AutonomousCommunityEntity`,
   `ProvinceEntity`, `MunicipalityEntity` y `LogisticZoneEntity` directamente
   junto a `CatalogRepository` en `internal/persistence/repository/` de
   `back/src/main/java/es/transporteslevante/modules/logistics/`. Mapear
   asociaciones diferidas sin borrado en cascada. Conservar claves ajenas,
   incluida la compuesta que exige una capital de la propia provincia.
2. **D2 · Detalle por nivel.** En `internal/domain/model/`, usar referencias
   ligeras con identidad y nombre para comunidad, provincia, zona, capital
   opcional y centro. Evitar ciclos y conservar tipos de valor y validaciones.
   `CommunityDetail` reúne comunidad y provincias; `ProvinceDetail`, provincia
   y municipios. Mapear dentro de la transacción sin exponer entidades ni
   proxies. Una colección vacía significa que no hay hijos, nunca que se
   omitió la consulta. Una página parcial no equivale al detalle completo.
3. **D3 · Consultas y escrituras.** Usar proyecciones para listados. Mantener
   filtros, búsqueda, orden por código, totales, paginación de mantenimiento
   y selector provincial completo. Preservar bloqueos de actualización,
   mezcla de campos de PATCH, validación de referencias y errores HTTP.

## Criterios de aceptación

- Probar reglas y mapeos sin Hibernate en el dominio. Verificar los dos
  detalles con y sin hijos. Comprobar que listar comunidades no lee municipios,
  que abrir una comunidad tampoco los carga y que las consultas SQL no crecen
  por fila (N+1).
- Ejecutar la suite de `back/` con MariaDB y migraciones Flyway. Comprobar
  altas, duplicados, cambios parciales, capital ajena, borrados restringidos
  sin cascada y ausencias. Verificar filtros, orden, búsqueda y ambos modos
  de listar municipios. Contrastar respuestas y errores con OpenAPI.
- Pasar las pruebas ArchUnit y Spring Modulith. Revisar que ningún modelo de
  negocio dependa de JPA y que solo la implementación del servicio acceda a
  persistencia desde el dominio (ADR-09).

## Documentación prevista

Actualizar `agents_wiki/backend/arquitectura.md`, `persistencia.md` en esa
carpeta y `agents_wiki/index.md`. Reescribir el ADR-08 de
`agents_wiki/backend/ADR.md`: «El repositorio del catálogo usa JPA con
entidades separadas, ubicadas junto al repositorio en `persistence/repository/`,
y proyecta cada nivel según el caso de uso para evitar que el dominio dependa
de Hibernate o cargue el árbol completo».

**Descartado:** anotar los modelos de negocio (acoplamiento a Hibernate),
cargar el árbol completo (lecturas innecesarias) y dejar las listas solo
en persistencia (el dominio necesita detalles por nivel).

**Fuera de alcance:** Angular, cambios de contrato HTTP, esquema y otros módulos.

**Dudas pendientes:** ninguna.
