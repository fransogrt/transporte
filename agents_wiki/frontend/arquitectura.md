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
| `core/` | Servicios transversales sin interfaz. Por ejemplo, `core/estado-tablas/` conserva el estado de visualización de los listados. | `api/` |
| `shared/ui/` | Componentes, diálogos y contenedores de interfaz genéricos, como `tl-tabla`, `tl-migas-pan`, el diálogo de confirmación y el aviso temporal de `dialogos/notificacion/`. | `shared/ui/` |
| `shared/common/` | Piezas propias de Transporte, como la cabecera, el marco de navegación y el acceso. | `shared/ui/`, `core/` y `api/` |
| `features/` | Páginas, diálogos y componentes de cada funcionalidad. | `shared/`, `core/`, `api/` y los componentes y diálogos de otras funcionalidades. A sus páginas se llega mediante el router. |

Cada funcionalidad del menú tiene un nombre en singular y en kebab-case. Una subfuncionalidad con opción propia de menú repite la organización. Las subcarpetas se crean cuando contienen alguna pieza; lo que comparten las páginas y los diálogos de una funcionalidad va en ficheros sueltos junto a ellas, como `features/geografia/paginas/pantalla.ts` o `features/geografia/dialogos/descarte-protegido.ts`. Las páginas y los diálogos se instancian mediante el router y `MatDialog`, respectivamente, y van sin selector; el aviso temporal se instancia con `MatSnackBar` y tampoco lo lleva. `features/` importa `core/` además de lo que preveía la referencia del curso, una ampliación admitida porque `core/` solo depende de `api/` (ADR-17 de [Decisiones de frontend](ADR.md)). Los componentes reutilizables y la raíz usan `tl-` como selector, y los tokens CSS propios `--tl-sys-`, para compartir las siglas de Transportes Levante y evitar prefijos incompatibles en componentes nuevos (ADR-15 de [Decisiones de frontend](ADR.md)).

## Navegación y estilos

- El componente raíz contiene el `router-outlet`. El marco de navegación vive en `shared/common/`. `app.routes.ts` carga las rutas por funcionalidad con `loadChildren` y cada fichero `paginas/<funcionalidad>.routes.ts` carga las páginas con `loadComponent`. Las URL siguen kebab-case y usan el plural para los recursos, como `/pedidos`. La ruta de una sección de gestión nombra la sección y lleva sus niveles en parámetros, como `/gestion-territorial/:codigoComunidad/:codigoProvincia`, porque no direcciona un recurso suelto sino una jerarquía; la carpeta de la funcionalidad (`features/geografia/`) conserva el nombre del concepto (ADR-16 de [Decisiones de frontend](ADR.md)).
- `core/titulo-documento/` compone el título de la pestaña con el `title` de la ruta, seguido del nombre de la aplicación, y deja solo el nombre en las rutas sin título, para que la pestaña no arrastre el de la pantalla anterior. Hoy declaran `title` las tres rutas de gestión territorial; una pantalla cuyo nombre depende de un dato, como provincias y municipios, lo completa cuando lo recibe.
- `npm start` reenvía las peticiones `/api` al backend local mediante `web/proxy.conf.json`, declarado como `proxyConfig` de `web/angular.json`.
- `src/styles.scss` reúne el Sass global y aplica el tema de Material. Las escalas de diseño viven en `s01_utilities/`, los tokens de sistema y el reset en `s03_base/`, y la personalización de Material en `s02_vendor/material/`. Las otras carpetas agrupan bloques CSS reutilizables, layouts y utilidades globales: el aviso temporal en `s04_components/_notificacion.scss` y el layout de las pantallas de gestión en `s05_layouts/_gestion.scss`.
- Los controles se construyen con Angular Material y se personalizan con sus tokens y mixins. El foco de teclado de los controles que llevan el indicador de foco de Material —los botones, los elementos de los menús y las opciones de los desplegables— se habilita en `src/styles.scss` con los tokens `--mat-focus-indicator-*`: Material mantiene su anillo oculto hasta que se declaran y su `outline: none` anula el contorno general del reset, de modo que sin ellos un botón no muestra foco. El campo y el disparador del desplegable no dependen de esos tokens: marcan el foco con el indicador propio de `mat-form-field`, el contorno de la caja en la apariencia `outline` y la línea inferior en `fill`, además de la flecha del desplegable, todo en el color primario, que es el valor de reserva que les da Material, o en rojo de formulario cuando el campo está en error. El aviso temporal fija los tokens `--mat-snack-bar-*`, añade sobre la superficie del snackbar la franja lateral del tipo de aviso, para la que Material no ofrece token, y deja pasar el puntero por encima del aviso, de modo que no bloquea los controles que cubre; solo su botón de cerrar lo recibe. Una pieza propia tiene sentido si cubre una necesidad específica o recoge una composición que se repite. Las páginas componen la interfaz con los layouts y componentes disponibles.
- Los iconos son SVG declarado en el propio componente, sin fuente de iconos; su geometría procede de Feather Icons y de Lucide (ADR-13 de [Decisiones de frontend](ADR.md)).

[Referencia docente sobre estructura de carpetas](https://logongas.es/doku.php?id=clase:daw:diw:angular-estructura-carpetas)
