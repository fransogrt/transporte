---
description: Consumo de la API REST, estado de interfaz, almacenamiento local y uso de JavaScript moderno.
---

# Datos y estado del frontend

## API REST

El acceso a la [API de Transporte](../backend/api-e-integraciones.md) se concentra en los servicios de `front/src/app/api/` según la [arquitectura](arquitectura.md). Se utiliza el cliente HTTP de Angular siguiendo el patrón docente. El punto común `api.ts` reúne la URL base, la construcción de URLs y la extracción de mensajes de error. Las pantallas consumen modelos tipados y muestran los estados de carga, error y éxito que correspondan a cada interacción.

El equipo conoce el consumo de APIs REST con `fetch` y clientes como Axios. En esta SPA, el cliente de Angular permite conectar los servicios con la configuración y los interceptores comunes de la aplicación (ADR-01 y ADR-02 de [Decisiones de frontend](ADR.md)).

## Estado y almacenamiento

- El estado de una vista, como los filtros o la selección actual, vive en la propia vista. Los formularios reactivos representan los valores y errores de sus campos. Para el estado de interfaz que necesitan varias vistas se pueden usar servicios y Signals.
- El backend es la fuente de los estados de pedidos, pagos y expediciones. El cliente presenta los datos y las acciones disponibles según el rol y el estado. El servidor aplica la [autorización](../backend/seguridad.md) y devuelve el resultado de cada acción.
- `localStorage` sirve para preferencias de interfaz no sensibles que deben durar entre visitas. `sessionStorage` sirve para información no sensible que solo debe durar lo que dure la sesión de la pestaña. Los permisos, los datos privados de una expedición y las credenciales quedan fuera de ese almacenamiento.

## JavaScript moderno en Angular

TypeScript aprovecha la base de JavaScript ES6+ del equipo. Las clases y la inyección de dependencias organizan componentes y servicios. Las plantillas enlazan valores y eventos con el código Angular. Se recurre al DOM cuando una interacción lo requiere, por ejemplo, para integrar un mapa o devolver el foco a un control. Las promesas y `async/await` se usan en operaciones con un resultado único, como una [confirmación](dialogos.md), y los observables en flujos que emiten cambios asíncronos.

[Especificación unificada, apartado 17](../fuentes/transportes_levante.html#s17) · [Referencia docente sobre estructura de carpetas](https://logongas.es/doku.php?id=clase:daw:diw:angular-estructura-carpetas)
