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

**Fuente:** [Especificación unificada](../fuentes/transportes_levante.html), apartados 12 y 13.
