---
description: Autenticación y autorización de clientes, trabajadores y aplicaciones integradas.
---

# Seguridad

Los clientes acceden con CIF y los trabajadores con correo electrónico; ambos usan autenticación de usuario. Las aplicaciones externas usan una clave API en una cabecera específica. Las contraseñas se almacenan protegidas y las claves API no se registran en texto plano.

La autorización no se limita al rol: un cliente solo puede consultar o modificar recursos de su empresa. El seguimiento público utiliza una representación distinta que excluye datos de identidad, dirección y mercancía.

La regeneración de una clave API invalida la anterior. El cambio de contraseña exige verificar la contraseña actual y los trabajadores no modifican los datos de otros trabajadores.

**Fuente:** [Especificación unificada](../fuentes/transportes_levante.html), apartado 18.
