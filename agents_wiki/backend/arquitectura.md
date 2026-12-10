---
description: Organización propuesta del backend como monolito modular y sus límites de responsabilidad.
---

# Arquitectura del backend

La especificación plantea un monolito modular con una única aplicación Spring Boot y una única base de datos MariaDB. Sus módulos de negocio iniciales son:

- **Identidad**: clientes, trabajadores, credenciales, claves API y permisos.
- **Red logística**: geografía, zonas, tramos, rutas, categorías, tarifas y cotización.
- **Ventas**: carrito, pedidos, expediciones, cobros, seguimiento, factura emitida y albaranes.
- **Contabilidad**: facturas recibidas, pagos salientes y consultas contables.

Ventas puede consultar identidad y red logística; contabilidad puede consultar datos económicos de ventas. Los módulos intercambian identificadores y contratos públicos, no entidades de persistencia ni acceso directo a repositorios o tablas de otro módulo.

Los controladores adaptan HTTP; los casos de uso coordinan una intención y sus permisos; el dominio protege invariantes; y los adaptadores implementan persistencia e integraciones. Esta es una dirección de diseño de la especificación y debe validarse al implementar, no una decisión vigente registrada como ADR.

## Conceptos para interpretar el diseño

Un monolito modular conserva una unidad de despliegue y separa responsabilidades dentro de ella. No equivale a microservicios: sus contratos internos pueden invocarse directamente sin comunicación de red. Tampoco equivale a un módulo JPMS con `module-info.java`.

Los paquetes expresan los límites, pero una clase `public` puede ser accesible desde otro paquete aunque esté bajo `internal`. Las pruebas de arquitectura deben comprobar las restricciones deseadas. Spring Modulith deriva un modelo de módulos del código: primero hay que comprobar que descubre los módulos correctos y después verificar sus límites. Una interfaz nombrada puede abrir un paquete de contratos; no se presupone que todo subpaquete sea público.

La inyección por constructor hace explícitos los colaboradores y facilita sustituir adaptadores en pruebas. La inversión de dependencias permite que el núcleo defina contratos y que los detalles técnicos los implementen. Estos principios se solapan con arquitectura hexagonal, limpia y de cebolla: no representan tres arquitecturas adicionales adoptadas por el proyecto.

## Modelos, contratos e invariantes

El DTO transporta datos; el modelo protege reglas del negocio. Un value object representa un concepto por su valor y puede comprobar sus invariantes al construirse. Su inmutabilidad debe incluir los objetos que contiene: un record con una colección mutable no es profundamente inmutable por sí solo.

La validación de una petición y la protección del dominio son complementarias. Jakarta Validation se ejecuta cuando se invoca un validador o la integración correspondiente del framework; anotar un tipo no hace que toda construcción con `new` sea validada. Las invariantes del dominio deben proteger también entradas que no pasan por HTTP.

Un caso de uso coordina un flujo; las entidades y los servicios de dominio expresan las reglas que les corresponden. Los apuntes aconsejan extraer la lógica compartida en lugar de encadenar casos de uso. La distribución concreta entre servicios y modelos, y las reglas de dependencias de capas, requieren concretarse al implementar: esta síntesis no acredita restricciones ejecutables.

## Referencias de conocimiento

- [Monolito modular y Spring Modulith](https://cesguiro.es/doku.php/clase/daw/dws/modulith), nota local `Java - Monolito Modular y Spring Modulith`.
- [Validación e invariantes](https://cesguiro.es/doku.php/clase/daw/dws/validacion), notas locales `Java - Value Objects` y `Java - Validacion de Entrada`.
- Notas locales `Java - Arquitectura por Capas`, `Java - Arquitectura Hexagonal`, `Java - Arquitectura Limpia` y `Java - Arquitectura de Cebolla`.

**Fuente:** [Especificación unificada](../fuentes/transportes_levante.html), apartados 12 y 13.
