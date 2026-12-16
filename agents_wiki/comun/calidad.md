---
description: Estrategia de pruebas, verificación de contratos y controles de calidad del proyecto.
---

# Calidad y pruebas

La estrategia prioriza pruebas unitarias de rutas, clasificación, precios y estados; pruebas de integración para persistencia e integraciones; y pruebas de interfaz y extremo a extremo para los flujos de usuario.

Los contratos de cálculo, contratación, cancelación, mensajes y seguridad requieren pruebas específicas de tipos, literales, códigos de respuesta, orden de validación e idempotencia. En el backend existen dos pruebas de arquitectura: `back/src/test/java/es/transporteslevante/ModulithArchitectureTest.java`, que verifica el descubrimiento de módulos, los contratos expuestos y los límites generales con `verify()` de Modulith, y `back/src/test/java/es/transporteslevante/modules/logistics/CatalogArchitectureTest.java`, que verifica con ArchUnit las reglas de capas del catálogo territorial (ADR-09 de [Decisiones del backend](../backend/ADR.md)). El grafo de dependencias entre módulos y las restricciones de infraestructura siguen sin configurar.

La fuente también propone cobertura, análisis estático, linters, aceptación, seguridad, carga y observabilidad. Cada práctica solo se considera realizada con una evidencia de ejecución; la selección de herramientas y umbrales se concretará al implementar.

## Separar qué demuestra cada prueba

- **Dominio y value objects:** probar invariantes, valores límite y rechazos con objetos reales; sin necesidad de arrancar Spring o una base de datos.
- **Casos de uso:** comprobar resultados y colaboraciones relevantes mediante contratos, usando dobles cuando permitan aislar otros módulos.
- **Frontera HTTP:** comprobar deserialización, validación de entrada, códigos de estado y estructura de errores. Una prueba unitaria del dominio no demuestra que la ruta active correctamente la validación.
- **Arquitectura:** comprobar descubrimiento de módulos, contratos expuestos y restricciones declaradas. `verify()` de Modulith no acredita reglas propias de capas, infraestructura o dependencias que no se hayan configurado; las reglas de capas declaradas se comprueban con ArchUnit.
- **Integración:** comprobar la colaboración real de los componentes incluidos. Una prueba modular con contexto reducido no equivale automáticamente a una prueba completa de la aplicación.

El manejador compartido de errores puede probar su formato de forma centralizada; las operaciones siguen necesitando evidencia de que producen los errores acordados. Se evita repetir mecánicamente todos los casos internos del dominio en cada prueba HTTP.

## Verificación del contrato OpenAPI

Según ADR-01 de [Decisiones del backend](../backend/ADR.md), la especificación es la fuente de verdad. Validar su sintaxis, revisar compatibilidad entre versiones y comprobar solicitudes y respuestas de la implementación son comprobaciones distintas. Swagger UI no sustituye ninguna de ellas.

El catálogo territorial valida su documento OpenAPI 3.1 mediante Swagger Parser
y las respuestas JSON ejercitadas mediante NetworkNT con JSON Schema 2020-12,
incluidas referencias locales, campos requeridos, tipos y propiedades adicionales.
`back/src/test/java/es/transporteslevante/modules/logistics/TerritorialContractTest.java`
ejecuta la validación del documento sin base de datos; `CatalogIntegrationTest.java`,
en la misma carpeta, aplica el contrato a las respuestas de sus flujos MockMvc con
MariaDB real y comprueba reglas de negocio, límites y restricciones SQL.
Estas pruebas se ejecutan con `mvn -f back/pom.xml test`; la integración
requiere las variables indicadas en [Persistencia](../backend/persistencia.md).
No constituyen una prueba de compatibilidad entre versiones ni validan
automáticamente todas las solicitudes posibles.

`back/src/test/java/es/transporteslevante/modules/logistics/internal/domain/service/impl/CatalogServiceImplTest.java`
ejercita la implementación del servicio con un doble de `CatalogRepository`, sin
contexto de Spring ni base de datos: la mezcla parcial del `PATCH` de provincia,
la validación de referencias, los borrados sin filas afectadas y el mapeo de
zonas. No acredita transacciones, proxy ni contrato HTTP.

La integración también contrasta la respuesta provincial completa del selector
con los códigos de MariaDB en orden, sin duplicados ni municipios de otras
provincias, incluida Burgos con 371 entradas. Comprueba repetibilidad sobre el
catálogo sin modificaciones, provincias vacías o inexistentes, formatos inválidos,
autenticación y conservación de la paginación de mantenimiento.

**Referencias de conocimiento:** notas locales `Java - API First`, `Java - Validacion de Entrada`, `Java - Value Objects` y `Java - Monolito Modular y Spring Modulith`. Fuentes docentes: [API First](https://cesguiro.es/doku.php/clase/daw/dws/api_first), [validación](https://cesguiro.es/doku.php/clase/daw/dws/validacion) y [Modulith](https://cesguiro.es/doku.php/clase/daw/dws/modulith).

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 19.
