---
description: Herramientas que usan el agente y la persona que trabajan en el proyecto, de dónde se cargan, qué archivos lee la skill de diseño impeccable, cuáles quedan solo en local y qué limitaciones tiene en este repositorio.
---

# Herramientas del proyecto

Las instrucciones de trabajo de los agentes están en `AGENTS.md`. Esta página describe las herramientas a las que remiten: qué aporta cada una, de dónde se carga y qué limitaciones tiene aquí.

## Skills del proyecto

Las skills propias viven en `.agents/skills/`, ubicación que descubren Codex y OpenCode:

- **`do-git-actions`**: gestiona issues, ramas, worktrees, commits y PR mediante planes verificables. Su procedimiento se cuenta en [Flujo Git](flujo-git.md).
- **`do-code`**: planifica, implementa y verifica un cambio de código autorizado. Consulta esta wiki y delega el análisis de impacto y la verificación en dos subagentes de solo lectura (ADR-03 de [Decisiones comunes](ADR.md)).
- **`do-plan`**: planifica un proyecto o cambio antes de implementarlo y prepara un plan revisable (ADR-05 y ADR-10 de [Decisiones comunes](ADR.md)).
- **`do-grilling`**: entrevista a la persona usuaria sobre decisiones de diseño, detecta supuestos y registra acuerdos y dudas. Se usa en la entrevista de `do-plan`, también cuando se reabre durante la validación o cuando la persona usuaria pide poner a prueba un plan, una decisión o una idea.
- **`do-plan-aplicar`**: aplica un plan guardado por `do-plan` con las demás skills y publica solo cuando está autorizado (ADR-10 de [Decisiones comunes](ADR.md)).
- **`wiki`**: reglas de esta wiki: dónde está, cómo se organiza y el formato de sus páginas (ADR-04 de [Decisiones comunes](ADR.md)).

## Diseño de interfaz: `impeccable`

El diseño de interfaz se apoya en la skill `impeccable` (ADR-14 de [Decisiones comunes](ADR.md)): diseña, revisa y pule interfaces y se invoca con `/impeccable <comando>`.

### De dónde se carga

- La skill vive en `.opencode/skills/impeccable/` y su comando en `.opencode/commands/impeccable.md`. La skill se versiona tal como la publica upstream: para su carpeta, `.gitattributes` impide que Git convierta los finales de línea o compruebe los espacios en blanco.
- El motor ejecutable no se versiona. El lanzador, `.opencode/skills/impeccable/scripts/impeccable`, lo busca en la caché del usuario (`~/.impeccable/bin/<versión>/`) y, si falta, lo descarga de la página de `releases` del repositorio `pbakaus/impeccable` comprobando su suma con `.opencode/skills/impeccable/scripts/engine-checksums.txt`, que viaja dentro de la propia skill: la primera ejecución necesita red.

### Qué archivos lee

Se versionan:

- `PRODUCT.md`, que describe el producto, y `DESIGN.md`, que describe el lenguaje visual vigente ([Paleta de color](../frontend/paleta.md)). Los genera la propia skill con `/impeccable init` y `/impeccable document`, y el resto de comandos los lee antes de trabajar.
- `.impeccable/config.json`, la configuración compartida.
- `.impeccable/design.json`, el sidecar de `DESIGN.md`: recoge lo que el frontmatter de este no admite (rampas tonales, sombras, movimiento, puntos de ruptura, fragmentos de componentes y la narrativa literal). El motor lo lee para el mapa de `DESIGN.md` que entrega `impeccable context` y para `impeccable design-lookup`.

Quedan solo en local, ignorados por `.gitignore`:

- `.impeccable/config.local.json`: preferencias de quien desarrolla y consentimiento del hook.
- `.impeccable/hook.cache.json` y `.impeccable/hook.pending.json`: estado del hook (su caché y su cola de pendientes).
- `.impeccable/live/` y la carpeta `.impeccable/` de `web/`: estado del servidor del modo visual (sesiones, recibos, capturas y su configuración, que la skill vuelve a pedir cuando falta).
- Lo que el modo visual inyecta en el código de la aplicación (`.impeccable-live/`, `src/lib/impeccable/` y los plugins `impeccable-live.client.ts`), que deja en local el bloque `impeccable-live-ignore` de `web/.gitignore`.
- `.opencode/skills/impeccable/scripts/bin/`: un motor colocado junto al lanzador.
- `.impeccable/critique/`, donde se guardan los informes de `/impeccable critique`, se ignora a sí misma con su propio `.gitignore`.

### Comandos principales

| Comando | Para qué |
|---|---|
| `/impeccable init` | Generar `PRODUCT.md`, con una entrevista sobre el producto. |
| `/impeccable document` | Generar `DESIGN.md` a partir del código. |
| `/impeccable critique` | Revisar el diseño de una pantalla con puntuación y hallazgos. |
| `/impeccable audit` | Comprobar accesibilidad, rendimiento y diseño adaptable. |
| `/impeccable polish` | Última pasada de calidad antes de publicar. |
| `/impeccable shape` | Planificar la experiencia y la interfaz antes de programar. |
| `/impeccable extract` | Extraer tokens y componentes reutilizables. |
| `/impeccable live`, `/impeccable generate` | Modo visual: elegir elementos en el navegador y generar variantes. |

`init`, `document` y `shape` son interactivos: preguntan a la persona usuaria. El resto de comandos de ajuste (`animate`, `bolder`, `layout`, `typeset`…) está en la tabla de `.opencode/skills/impeccable/SKILL.md`.

### El hook de diseño

`.impeccable/config.json` deja el hook habilitado, pero su consentimiento es local y sus manifiestos son por agente, y OpenCode no figura entre los agentes para los que la skill los instala (`.opencode/skills/impeccable/reference/hooks.md`). El repositorio no tiene ningún manifiesto cableado (`impeccable hooks status`: «not wired in any harness»), así que el detector se ejecuta a mano con `.opencode/skills/impeccable/scripts/impeccable detect --json --changed`, la orden que imprime la salida de `impeccable context` (`MANUAL_DETECTOR_REQUIRED`).

### Limitaciones en este repositorio

- **Páginas renderizadas.** `impeccable shot` devuelve un fotograma en blanco al capturar `/gestion-territorial`. La comprobación de las páginas renderizadas se hace con otro navegador.
- **Detector sobre el código.** `impeccable detect` analiza `.scss` y `.ts` solo con reglas de expresiones regulares: las de elemento (texto diminuto, contraste, desbordado…) no se ejecutan en ellos, aunque las plantillas `.html` sí pasan por el motor de HTML. Los hallazgos se quedan cortos («undercount», avisa el motor); la comprobación completa exige analizar el servidor de desarrollo en ejecución.
- **Capturas en Orca.** En el navegador incrustado de Orca una pestaña en segundo plano no se pinta cuando hay más de una abierta: las capturas se hacen con una sola pestaña abierta.
