---
description: "Rediseño del portal de cliente: barra oscura propia, canvas claro y ficha pulida para /mis-datos, sin simular sesión ni inventar datos."
sources:
  - resource: /agents_wiki/frontend/ADR.md
    title: Decisiones de frontend (ADR-06 y ADR-07 vigentes)
  - resource: /agents_wiki/frontend/experiencia.md
    title: Experiencia de usuario, área portal del cliente
  - resource: /web/src/app/shared/common/cabecera/cabecera.scss
    title: Cabecera común con variante de cliente donde se produce el solape
  - resource: /web/src/app/features/mis-datos/paginas/mis-datos/mis-datos.scss
    title: Ficha de mis-datos con fondo arena a sustituir
  - resource: https://github.com/fransogrt/transporte/issues/66
    title: Issue #66, pantalla Mis datos y cabecera del cliente
---

# Diseño del portal de cliente (mis-datos)

**Objetivo:** que la zona que ven los clientes (`/mis-datos`) parezca un producto
real: barra de cabecera oscura propia sobre un canvas claro sin beige y ficha
pulida, manteniendo la simulación honesta de ADR-07.

## Intención

La pantalla funciona, pero la cabecera se pisa en anchos intermedios y el fondo
beige no transmite portal profesional. Se rediseña la presentación por
estructura (barra oscura, canvas, jerarquía, estados) sin inventar contenidos
operativos, porque no hay backend ni sesión todavía.

Parte del estado vigente: rama `feature/mis-datos-cliente` (issue #66) con cinco
commits; la cabecera ya tiene variante de cliente y la ficha banda de identidad,
sección e IBAN validado.

## Decisiones aprobadas

- **D1 · Canvas claro azulado.** Fondo de `.mis-datos` con
  `color-mix(in srgb, var(--mlt-sys-color-azul-1) 5%, var(--mlt-sys-color-blanco-9))`;
  fuera el arena y el degradado radial. Las tarjetas blancas destacan sin
  bordes duros. Aprobada en entrevista (opción b).
- **D2 · Cabecera de cliente oscura.** La variante de cliente de `mlt-cabecera`
  usa `azul-2` de fondo con enlaces blancos, «Mis datos» subrayado como estado
  activo, avatar claro y «Salir» destacado. El panel del menú compacto sigue
  blanco. La cabecera pública no cambia. Aprobada en entrevista (opción b).
  **Candidata a ADR-08** en `agents_wiki/frontend/ADR.md`.
- **D3 · Realismo sin datos ficticios.** Nada de widgets de resumen, saldos ni
  pedidos de ejemplo: el realismo lo dan estructura y estados. Aprobada en
  entrevista (opción a).

## Requisitos verificables

1. **Clase de variante.** La cabecera aplica `cabecera--cliente` cuando
   `cliente()` es verdadero; todos los overrides de Material
   (`--mat-toolbar-*`, `--mat-button-*`, `--mat-icon-button-*`) quedan
   acotados a esa clase y no afectan a la cabecera pública.
2. **Contraste.** Texto y enlaces blancos sobre `azul-2` cumplen contraste AA
   (azul-2 ≈ #04182c, blanco ≈ 18.9:1); el estado activo se marca con
   subrayado además del peso.
3. **Solape resuelto con números.** En modo cliente: logo de 160 px, nombre de
   usuario con máximo 9 rem, avatar de 2 rem, etiqueta «Portal del cliente»
   visible solo desde 90 rem y «Salir» desde 85 rem, gap de fila reducido.
   Presupuesto a 85 rem (1360 px): logo 160 + navegación ≈ 590 + usuario ≈ 190
   + Salir ≈ 80 + separaciones ≈ 100 ≈ 1 120 px, con holgura frente a 1 360 px.
4. **Canvas.** `.mis-datos` usa el mix de D1; se elimina el radial sobre arena.
5. **Ficha.** Se conservan banda azul-2 del CIF, `h2` «Información de la
   empresa», hint de IBAN y avisos `role="status"`; sombra y borde suavizados
   para flotar sobre el canvas nuevo.
6. **Estados.** Hover y foco visibles en navegación y acciones; hamburger en
   oscuro dentro de la barra y menú con panel blanco.
7. **Pruebas.** `mis-datos.spec.ts` actualizado: clase `cabecera--cliente`
   presente en la página de cliente y ausente en la pública, estructura y aria
   existentes; sin aserciones frágiles de color computado.
8. **Documentación.** ADR-08 en `agents_wiki/frontend/ADR.md` y párrafo de
   `experiencia.md` actualizado (barra oscura, canvas claro). ADR-07 se
   mantiene intacto: la vista sigue sin simular sesión ni guardado.

## Verificación

- `npm test -- --watch=false`, `npm run build`, Prettier y `git diff --check`
  desde `web/`.
- Contraste AA calculado para los pares nuevos.
- Revisión visual en navegador pendiente de la implementación (`npm start`,
  ruta `/mis-datos`, anchos 20, 56, 85 y 90 rem).

## Dudas pendientes

- La revisión visual en navegador no bloquea el diseño; se hará al implementar.
  La resolvería abrir la página en varios anchos.

## Descartado

- **Widgets de resumen con datos ficticios:** contradice ADR-07 y ensuciaría la
  futura conexión real (D3).
- **Cabecera clara para el portal:** descartada por D2; no distingue la zona
  privada.
- **Cambiar el logo:** el logo horizontal es el activo de identidad compartido
  con la web pública; sustituirlo rompería la coherencia.

## Fuera de alcance

- Páginas del portal que aún no existen (Pedidos, Expediciones, Carrito).
- Autenticación, sesión y persistencia reales.
- Cabecera pública y demás rutas (`/`, `/acceso`, `/registro`, `/seguimiento`).

**Aprobación previa:** ninguna
