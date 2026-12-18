---
description: Estructura obligatoria de carpetas, dependencias, rutas y estilos de la aplicación Angular.
---

# Arquitectura del frontend

La aplicación se define como una SPA en Angular y TypeScript con componentes standalone, Angular Router, formularios reactivos y Angular Material (ADR-01 de [Decisiones de frontend](ADR.md)). La aplicación vive en `web/` y la primera ruta carga la portada pública. Desde esa carpeta se arranca con `npm ci` y `npm start`.

## Estructura obligatoria

La organización bajo `web/` sigue el ADR-02 de [Decisiones de frontend](ADR.md).

```text
web/src/
├── styles/
│   ├── s01_utilities/
│   ├── s02_vendor/material/
│   ├── s03_base/
│   ├── s04_components/
│   ├── s05_layouts/
│   └── s06_global/
└── app/
    ├── api/
    │   ├── api.ts
    │   ├── <controller>/
    │   └── views/
    ├── core/<tema>/
    ├── shared/
    │   ├── ui/
    │   │   ├── componentes/<nombre>/
    │   │   ├── dialogos/<nombre>/
    │   │   └── layout/<nombre>/
    │   └── common/<nombre>/
    └── features/<funcionalidad>/
        ├── paginas/
        │   ├── <funcionalidad>.routes.ts
        │   └── <nombre>/
        ├── dialogos/<nombre>/
        ├── componentes/<nombre>/
        └── <subfuncionalidad>/
```

| Carpeta | Responsabilidad | Dependencias internas entre carpetas |
| --- | --- | --- |
| `api/` | Comunicación con el servidor. Una carpeta por controlador Java, en kebab-case y sin el sufijo `Controller`. Contiene el servicio `<controller>-api.ts`, sus pruebas y sus modelos `*.model.ts`. `views/` alberga modelos devueltos por varios controladores. | `api/` |
| `core/` | Servicios transversales sin interfaz. Por ejemplo, `core/auth/` agrupa sesión, guards e interceptor. | `api/` |
| `shared/ui/` | Componentes, diálogos y contenedores de interfaz genéricos. | `shared/ui/` |
| `shared/common/` | Piezas propias de Transporte, como la cabecera, el marco de navegación y el acceso. | `shared/ui/`, `core/` y `api/` |
| `features/` | Páginas, diálogos y componentes de cada funcionalidad. | `shared/`, `api/` y los componentes y diálogos de otras funcionalidades. A sus páginas se llega mediante el router. |

Cada funcionalidad del menú tiene un nombre en singular y en kebab-case. Una subfuncionalidad con opción propia de menú repite la organización. Las subcarpetas se crean cuando contienen alguna pieza. Las páginas y los diálogos se instancian mediante el router y `MatDialog`, respectivamente, y van sin selector. Los componentes reutilizables y la raíz usan `tl-` como selector, y los tokens CSS propios `--tl-sys-`, para compartir las siglas de Transportes Levante y evitar prefijos incompatibles en componentes nuevos (ADR-15 de [Decisiones de frontend](ADR.md)).

## Navegación y estilos

- El componente raíz contiene el `router-outlet`. El marco de navegación vive en `shared/common/`. `app.routes.ts` carga las rutas por funcionalidad con `loadChildren` y cada fichero `paginas/<funcionalidad>.routes.ts` carga las páginas con `loadComponent`. Las URL siguen kebab-case y usan el plural para los recursos, como `/pedidos`.
- `src/styles.scss` reúne el Sass global y aplica el tema de Material. Las escalas de diseño viven en `s01_utilities/`, los tokens de sistema y el reset en `s03_base/`, y la personalización de Material en `s02_vendor/material/`. Las otras carpetas agrupan bloques CSS reutilizables, layouts y utilidades globales.
- Los controles se construyen con Angular Material y se personalizan con sus tokens y mixins. Una pieza propia tiene sentido si cubre una necesidad específica o recoge una composición que se repite. Las páginas componen la interfaz con los layouts y componentes disponibles.
- Los iconos son SVG declarado en el propio componente, sin fuente de iconos; su geometría procede de Feather Icons y de Lucide (ADR-13 de [Decisiones de frontend](ADR.md)).

[Referencia docente sobre estructura de carpetas](https://logongas.es/doku.php?id=clase:daw:diw:angular-estructura-carpetas)
