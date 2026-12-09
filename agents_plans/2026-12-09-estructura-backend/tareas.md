---
description: Propuesta para establecer la estructura inicial del backend como monolito modular.
sources:
  - resource: /agents_wiki/backend/arquitectura.md
  - resource: https://cesguiro.es/doku.php/clase/daw/dws/modulith
---

# Estructura inicial del backend

**Estado: borrador pendiente de aprobación.** Guardar este documento o abrir una PR no autoriza su implementación.

## Intención y contexto

Crear una base Spring Boot compilable como monolito modular, con límites y una prueba de arquitectura, sin funcionalidad de negocio. Existe una web Angular, pero todavía no hay backend. La arquitectura prevista contempla identidad, red logística, ventas y contabilidad.

## Estructura propuesta

- Crear `backend/` como proyecto Maven con Java 25, `groupId` y paquete `es.transporteslevante` y `artifactId` `transporte`.
- Al aplicar el plan, comprobar y fijar la última versión estable de Spring Boot compatible con Java 25 y Spring Modulith. Añadir dependencias web, JPA, MariaDB, Flyway, Security y Modulith; comprobar el soporte de Flyway para MariaDB.
- Bajo `src/main/java/es/transporteslevante/`, organizar `modules/`, `infrastructure/config/`, `infrastructure/security/` y `shared/`.
- Usar `modules/` como contenedor físico de cuatro módulos lógicos planos e independientes: `identity`, `logistics`, `sales` y `accounting`, declarados explícitamente en Spring Modulith con esos identificadores cortos.
- Cada módulo tendrá una interfaz pública vacía, respectivamente `IdentityExternal`, `LogisticsExternal`, `SalesExternal` o `AccountingExternal`, y un paquete `dto/` público declarado con `package-info.java` y `@NamedInterface`. Los DTO públicos se reservan al intercambio entre módulos; los futuros DTO internos irán dentro de `internal`.
- Preparar en cada módulo `internal/application`, `internal/controller`, `internal/usecase`, `internal/domain` e `internal/persistence`. Usar `.gitkeep` para conservar las carpetas vacías. No crear operaciones, implementaciones ni DTO ficticios.
- Mantener la seguridad predeterminada sin personalizar; no crear endpoints ni usuarios propios.

## Verificación

- Con Java 25, compilar el proyecto Maven y ejecutar la prueba de arquitectura.
- La prueba, sin levantar el contexto ni conectar una base de datos, comprobará el conjunto exacto de cuatro módulos, sus paquetes y la pertenencia de las interfaces, y ejecutará la verificación general de límites de Modulith.
- No atribuir a esa verificación cobertura del grafo de dependencias, las capas o la infraestructura.
- No se exige arrancar la aplicación ni conectar una base de datos. No desactivar autoconfiguración como requisito: la configuración JPA y la conexión se resolverán en trabajo futuro.

## Documentación al implementar

- Actualizar `agents_wiki/backend/arquitectura.md` con la estructura efectivamente implementada.
- Crear `agents_wiki/backend/ADR.md` para registrar la decisión organizativa.
- Actualizar el índice de la wiki y revisar las páginas pertinentes de persistencia, seguridad y calidad, distinguiendo lo implementado de lo pendiente.

## Alternativas descartadas

- Situar los módulos al nivel raíz en vez de bajo `modules/`.
- Organizar el backend únicamente en capas técnicas globales.
- Exigir en esta entrega el arranque sin base de datos.

## Fuera de alcance

Negocio, endpoints, DTO y operaciones ficticias, conexión efectiva a base de datos, migraciones reales, implementación JPA, autenticación o autorización propias, despliegue y creación de issue.

## Trabajo futuro

Como candidato a un issue posterior, definir restricciones `allowedDependencies` para el grafo de módulos, reglas para `infrastructure` y `shared`, y una prueba con ejemplos de dependencias permitidas y prohibidas. No crear ese issue ahora.
