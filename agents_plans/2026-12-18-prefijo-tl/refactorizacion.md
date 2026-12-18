---
description: Unificar los selectores Angular y los tokens CSS de Transportes Levante bajo el prefijo tl sin cambios visuales ni funcionales.
sources:
  - resource: /web/angular.json
  - resource: /web/src/styles/s03_base/_system-tokens.scss
  - resource: /agents_wiki/frontend/arquitectura.md
  - resource: /agents_wiki/frontend/ADR.md
---
# Unificación del prefijo del frontend

**Estado:** APPROVED · Issue [#89](https://github.com/fransogrt/transporte/issues/89) · `refactor/prefijo-tl`

**Aprobación previa:** ninguna

Contenido y guardado autorizados explícitamente por separado. Sin decisiones pendientes.

## Intención y contexto

Identificar de forma coherente los componentes y estilos de Transportes Levante antes de abordar Gestión territorial (#90). `web/angular.json` genera el prefijo `mlt`; lo utilizan seis selectores y las variables del sistema de diseño. Mantener el comportamiento y el aspecto actuales.

## Decisiones y ejecución

- D25 (APPROVED). El usuario eligió cambiar todo el frontend frente a limitar el cambio a la tabla, para evitar dos convenciones. En `web/angular.json` fijar `prefix` a `tl`. Migrar de `mlt-` a `tl-` los selectores `root`, `cabecera`, `footer`, `dialogo`, `panel-trabajador` y `tabla`, incluida la raíz de `web/src/index.html`, sus usos en plantillas, estilos, consultas y pruebas.
- D26 (APPROVED). El usuario aceptó extender esa convención a CSS: migrar todas las declaraciones y referencias `--mlt-sys-*` a `--tl-sys-*`, conservando valores, cascada y apariencia.

## Verificación y aceptación

- [ ] Revisar el diff y buscar referencias residuales en todo `web/`: no quedan usos funcionales de `mlt`; la configuración de generación usa `tl`.
- [ ] En `web/`, ejecutar `npm run build` y `npm test -- --watch=false`. Verificar arranque, renderizado y pruebas de los componentes migrados.
- [ ] Comparar antes y después en web pública, portal y panel, incluida la tabla y un modal, en vista amplia y estrecha. Comprobar que no hay regresiones visuales ni de interacción. Conservar evidencia fuera del repositorio según AGENTS.md.

## Documentación prevista

Actualizar `agents_wiki/frontend/arquitectura.md`, `dialogos.md`, `ADR.md` y las demás páginas vigentes que citen selectores o tokens afectados. En las decisiones vigentes sustituir los nombres antiguos. Texto para la convención: «Los componentes reutilizables y la raíz usan `tl-`, y los tokens CSS propios `--tl-sys-`, para compartir las siglas de Transportes Levante y evitar prefijos incompatibles en componentes nuevos». Mantener los planes históricos.

## Descartado

Renombrar solo la tabla o conservar dos prefijos: dejaría inconsistentes los estilos y componentes compartidos.

## Fuera de alcance

Rediseño, cambios de comportamiento, backend y Gestión territorial. La implementación de #90 depende de la integración de este cambio en `develop`.
