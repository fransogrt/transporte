---
description: Experiencias de usuario, navegación y reglas de interacción para la web, clientes y trabajadores.
---

# Experiencia de usuario

La interfaz se divide en tres experiencias:

- **Web pública**: cálculo de expediciones, seguimiento y acceso.
- **Portal del cliente**: pedidos, detalle, nuevas expediciones, carrito, seguimiento y perfil.
- **Panel del trabajador**: pedidos, operaciones logísticas, clientes, tarifas, tramos, geografía, facturas y contabilidad.

El cálculo puede hacerse sin iniciar sesión. La contratación y las direcciones solo se muestran al cliente autenticado. Las pantallas siguen el patrón listado y detalle; muestran únicamente acciones permitidas por el rol y el estado, aunque el servidor conserva la validación definitiva.

El diseño planteado usa Angular y Angular Material, componentes autónomos, formularios reactivos y organización por funcionalidades. Estas elecciones técnicas son propuestas de la especificación pendientes de contraste con la implementación.

**Fuente:** [Especificación unificada](../fuentes/transportes_levante.html), apartado 17.
