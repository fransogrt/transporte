---
description: Decisiones vigentes sobre Angular, la estructura docente y los diálogos de Angular Material.
---

# Decisiones de frontend

## ADR-01 · La SPA usa Angular y Angular Material

**Contexto:** Transporte necesita una interfaz pública y dos áreas autenticadas. El equipo conoce los fundamentos de las SPA y el curso aporta ejemplos en Angular y Angular Material.
**Decisión:** Usar Angular con TypeScript, componentes standalone, Angular Router y formularios reactivos. Usar Angular Material para los controles y Sass y tokens de diseño para su personalización.
**Alternativas descartadas:** React, Vue y una SPA en JavaScript sin framework. Angular permite seguir las referencias docentes y aprovechar directamente los componentes de Material.
**Consecuencias:** Las tres áreas comparten tecnología, componentes y convenciones de [arquitectura](arquitectura.md) y [acceso a datos](datos-y-estado.md).

## ADR-02 · La estructura de carpetas sigue la referencia del curso

**Contexto:** La especificación unificada incluye un árbol ilustrativo de Angular y el curso establece una estructura común para sus proyectos.
**Decisión:** Adoptar como obligatoria la [estructura de carpetas del curso](https://logongas.es/doku.php?id=clase:daw:diw:angular-estructura-carpetas) bajo `front/`, con sus convenciones de nombres y dependencias.
**Alternativas descartadas:** Adoptar el árbol ilustrativo de la especificación, que agrupa servicios HTTP y modelos de seguimiento dentro de la funcionalidad.
**Consecuencias:** La [arquitectura](arquitectura.md) fija la ubicación de cada pieza. El [mapa de seguimiento](mapa-de-seguimiento.md) aplica esta misma estructura.

## ADR-03 · Los diálogos tienen un marco común y un servicio propio

**Contexto:** Las confirmaciones y otras interacciones breves requieren un comportamiento modal coherente.
**Decisión:** Adoptar el [patrón docente de diálogos](https://logongas.es/doku.php?id=clase:daw:diw:angular-dialogos) con `MatDialog`, el marco `mlt-dialogo` y un servicio de apertura por diálogo.
**Alternativas descartadas:** Abrir cada diálogo directamente desde las páginas o implementar ventanas modales a mano. El patrón docente concentra la configuración y mantiene un marco común.
**Consecuencias:** Cada servicio define los datos de entrada y el resultado de su [diálogo](dialogos.md). Las páginas llaman al servicio correspondiente.
