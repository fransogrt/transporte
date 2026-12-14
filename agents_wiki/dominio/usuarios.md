---
description: Actores de la plataforma y las capacidades funcionales que les corresponden.
---

# Usuarios y actores

Transportes Levante es una plataforma B2B para contratar, gestionar y supervisar expediciones de mercancías entre empresas.

- **Visitante**: calcula expediciones, consulta precios, plazos, rutas y seguimiento público, e inicia el registro. No contrata ni accede a información privada.
- **Cliente**: empresa contratante. Gestiona sus datos, carrito, pedidos propios, pagos pendientes, facturas, albaranes y seguimiento.
- **Trabajador**: usuario interno que administra la operación logística, los catálogos, los cobros y la contabilidad.
- **Sistemas externos**: empresas cliente automatizadas mediante clave API y el banco, que confirma transferencias y ejecuta pagos.

El cliente se identifica mediante CIF y solo puede modificar nombre, IBAN y contraseña; no puede cambiar el CIF ni darse de baja. El trabajador se identifica mediante correo electrónico, es dado de alta por otro trabajador y no puede eliminarse a sí mismo. La autorización debe limitar siempre los pedidos y expediciones a su empresa propietaria.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 2.
