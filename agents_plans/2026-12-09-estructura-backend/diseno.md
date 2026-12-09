---
description: Diseño propuesto para la estructura inicial del backend como monolito modular.
sources:
  - resource: /agents_wiki/backend/arquitectura.md
  - resource: https://cesguiro.es/doku.php/clase/daw/dws/modulith
---

# Diseño de la estructura inicial del backend

**Estado: pendiente de revisión y aprobación tras la división del documento.** El documento único anterior recibió aprobación; esta reorganización no autoriza por sí sola la implementación.

**Aprobación previa:** ninguna para esta versión dividida y ampliada. El usuario aprobó explícitamente el documento único anterior en la conversación.

## Intención y contexto

Crear una base Spring Boot compilable como monolito modular, con límites y una prueba de arquitectura, sin funcionalidad de negocio. Existe una web Angular, pero todavía no hay backend. La arquitectura prevista contempla identidad, red logística, ventas y contabilidad.

## Arquitectura y responsabilidades

- `backend/` será un proyecto Maven con Java 25, `groupId` y paquete `es.transporteslevante` y `artifactId` `transporte`.
- Se fijará al aplicar el plan la última versión estable de Spring Boot compatible con Java 25 y Spring Modulith. Se contemplan web, JPA, MariaDB, Flyway, Security y Modulith; hay que comprobar el soporte de Flyway para MariaDB.
- Bajo `src/main/java/es/transporteslevante/` se organizarán `modules/`, `infrastructure/config/`, `infrastructure/security/` y `shared/`.
- `modules/` contendrá cuatro módulos lógicos planos independientes: `identity`, `logistics`, `sales` y `accounting`, declarados explícitamente en Spring Modulith con esos identificadores cortos.
- Cada módulo tendrá una interfaz pública vacía, respectivamente `IdentityExternal`, `LogisticsExternal`, `SalesExternal` o `AccountingExternal`, y un paquete `dto/` público declarado con `package-info.java` y `@NamedInterface`. Los DTO públicos se reservan al intercambio entre módulos; los futuros DTO internos irán dentro de `internal`.
- Cada módulo tendrá `internal/application`, `internal/controller`, `internal/usecase`, `internal/domain` e `internal/persistence`. Se usarán `.gitkeep` para conservar carpetas vacías, sin operaciones, implementaciones ni DTO ficticios.
- La seguridad permanecerá predeterminada, sin endpoints ni usuarios propios.

### Árbol de carpetas previsto

```text
backend/
├── pom.xml
└── src/
    ├── main/java/es/transporteslevante/
    │   ├── modules/
    │   │   ├── identity/
    │   │   │   ├── IdentityExternal.java
    │   │   │   ├── dto/package-info.java
    │   │   │   └── internal/
    │   │   │       ├── application/
    │   │   │       ├── controller/
    │   │   │       ├── usecase/
    │   │   │       ├── domain/
    │   │   │       └── persistence/
    │   │   ├── logistics/
    │   │   │   ├── LogisticsExternal.java
    │   │   │   ├── dto/package-info.java
    │   │   │   └── internal/
    │   │   │       ├── application/
    │   │   │       ├── controller/
    │   │   │       ├── usecase/
    │   │   │       ├── domain/
    │   │   │       └── persistence/
    │   │   ├── sales/
    │   │   │   ├── SalesExternal.java
    │   │   │   ├── dto/package-info.java
    │   │   │   └── internal/
    │   │   │       ├── application/
    │   │   │       ├── controller/
    │   │   │       ├── usecase/
    │   │   │       ├── domain/
    │   │   │       └── persistence/
    │   │   └── accounting/
    │   │       ├── AccountingExternal.java
    │   │       ├── dto/package-info.java
    │   │       └── internal/
    │   │           ├── application/
    │   │           ├── controller/
    │   │           ├── usecase/
    │   │           ├── domain/
    │   │           └── persistence/
    │   ├── infrastructure/
    │   │   ├── config/
    │   │   └── security/
    │   └── shared/
    └── test/java/es/transporteslevante/
```

Las carpetas vacías llevarán `.gitkeep`. El mecanismo concreto de declaración explícita de módulos y la ubicación y nombre de la clase de arranque y de la prueba se determinarán al comprobar la versión elegida; el árbol no sustituye esa comprobación.

### Responsabilidades previstas

- `internal/application`: espacio reservado para coordinación de aplicación del módulo.
- `internal/controller`: espacio reservado para futuros controladores, sin endpoints en esta entrega.
- `internal/usecase`: espacio reservado para futuros casos de uso. La separación concreta respecto de `application` queda abierta, sin imponer interfaces ni dependencias ahora.
- `internal/domain`: espacio reservado para el modelo y las reglas de dominio.
- `internal/persistence`: espacio reservado para futuros detalles de persistencia del módulo.
- `infrastructure/config`: espacio reservado para configuración técnica.
- `infrastructure/security`: espacio reservado para configuración técnica de seguridad futura, manteniendo ahora los valores predeterminados.
- `shared`: espacio reservado para elementos compartidos cuyo contenido y reglas de dependencia están pendientes de definir.

Los contratos `*External` y los DTO públicos son para intercambio entre módulos, no contratos de endpoints. Estas responsabilidades orientan la organización; no añaden funcionalidad ni reglas de dependencia verificadas entre capas.

## Decisiones y ADR propuesto

Las decisiones anteriores se confirmaron durante la entrevista. Se propone registrar un ADR sobre la organización como monolito modular: agrupar los dominios bajo `modules/` explicita los límites entre ellos y distingue sus detalles internos de las interfaces de intercambio. La verificación de Modulith proporcionará una comprobación general de esos límites, sin atribuirle cobertura de reglas aún no definidas.

### Texto propuesto para `agents_wiki/backend/ADR.md`

Este texto es una propuesta para registrar al implementar, no una actualización de la wiki vigente:

> **Título:** Organización inicial del backend como monolito modular.
>
> **Contexto:** Se necesita una base backend compilable para los ámbitos de identidad, red logística, ventas y contabilidad, sin implementar negocio en esta entrega.
>
> **Decisión propuesta:** Usar Spring Boot y Spring Modulith, con cuatro módulos lógicos planos declarados explícitamente bajo el contenedor físico `modules/`. Cada módulo expone un contrato vacío y un paquete DTO nombrado para intercambio entre módulos y conserva sus detalles en `internal`. Se reservan espacios técnicos para configuración, seguridad y elementos compartidos.
>
> **Alternativas:** Módulos al nivel raíz, organización exclusivamente en capas técnicas globales y exigir arranque sin base de datos en esta entrega. Se descartaron en la entrevista.
>
> **Consecuencias:** La organización distingue módulos y contratos de sus detalles internos. Una prueba verifica descubrimiento exacto, pertenencia y límites generales sin arrancar contexto ni conectar base de datos. No garantiza reglas de capas, un grafo específico ni restricciones de infraestructura; estas quedan pendientes. La conexión JPA y la configuración de base de datos deberán resolverse posteriormente.

## Alternativas descartadas

- Situar los módulos al nivel raíz en vez de bajo `modules/`.
- Organizar el backend únicamente en capas técnicas globales.
- Exigir en esta entrega el arranque sin base de datos.

## Límites y cuestiones pendientes

No se incluyen negocio, endpoints, DTO y operaciones ficticias, conexión efectiva, migraciones reales, implementación JPA, autenticación o autorización propias, despliegue ni creación de issue. No se exige arrancar la aplicación ni conectar una base de datos, ni desactivar autoconfiguración como requisito: la configuración JPA y la conexión quedan para trabajo futuro.

Quedan por decidir y verificar las versiones compatibles y el soporte Flyway para MariaDB. El grafo `allowedDependencies`, las reglas de `infrastructure` y `shared` y pruebas con ejemplos de dependencias permitidas y prohibidas son trabajo futuro.

La futura issue solicitada se refiere específicamente a ejemplos de dependencias permitidas y prohibidas; las restricciones del grafo y de `infrastructure`/`shared` son decisiones aplazadas que deberán concretarse antes de atribuirles cobertura. No se crea esa issue en esta revisión.
