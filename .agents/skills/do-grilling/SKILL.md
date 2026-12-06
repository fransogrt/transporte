---
name: do-grilling
description: >
  Entrevista al usuario sobre decisiones de diseño, detecta supuestos y
  registra acuerdos y dudas. Usar en la fase de entrevista de do-plan,
  también cuando se reabra durante la validación, o cuando el usuario
  pida explícitamente poner a prueba un plan, decisión o idea.
---

# do-grilling

## Entrevista dentro de do-plan

Cuando `do-plan` cargue esta skill en su fase 2 o reabra la entrevista
durante la validación, sigue esta sección. El flujo independiente de más
abajo se reserva para invocaciones directas fuera de `do-plan`.

1. Toma el tema del encargo activo. Reutiliza el análisis de contexto,
   las fuentes y el registro de decisiones de `do-plan`, incluidas las
   respuestas de rondas anteriores. Identifica las dudas que podrían
   cambiar el plan y sus dependencias. Comprueba los hechos accesibles
   mediante lectura y pregunta al usuario si hay contradicciones que
   requieran su decisión.
2. Formula una sola pregunta por turno y espera la respuesta. Elige la
   decisión pendiente de mayor impacto cuyos prerrequisitos estén
   resueltos. Explica qué parte del plan afecta, presenta alternativas
   cuando ayuden y recomienda una opción con su motivo. Tras cada
   respuesta, revisa las decisiones dependientes y busca casos límite. Con el
   ámbito `decisions` de `--approve` o `--approve-all`, no preguntes para
   confirmar decisiones delegadas: resuélvelas y regístralas según el punto
   3; pregunta solo por requisitos no delegables, contradicciones o límites
   de la delegación.
3. Usa el registro y los estados de `do-plan`. Una recomendación queda
   como `PROPOSED` hasta que el usuario la acepte explícitamente. Si la
   invocación de `do-plan` incluye el ámbito `decisions` de `--approve` o
   `--approve-all`, las decisiones del encargo quedan delegadas: regístralas
   como `DELEGATED`, con la elección y su motivo, sin solicitar una
   confirmación por cada una. Si dice que no sabe, aplaza una decisión o deja
   una respuesta ambigua, aclárala con una pregunta de seguimiento si procede
   o consérvala como pendiente. El silencio nunca cuenta como aprobación ni
   como delegación.
4. Continúa sin límite fijo de preguntas hasta resolver las decisiones
   necesarias para redactar el plan o hasta que el usuario dé por
   terminada la entrevista. Para cada duda abierta, registra qué plan o
   parte afecta, qué trabajo queda condicionado y qué permitiría
   resolverla.
5. Devuelve el registro actualizado a `do-plan` en la conversación.
   Comprueba que cada acuerdo remite a una respuesta explícita o a una
   delegación y que las dudas siguen visibles. `do-plan` se encarga de
   validar, redactar, solicitar la aprobación del plan y gestionar su
   guardado. El cierre de la entrevista no aprueba el plan.

Esta modalidad funciona con el contexto que aporta `do-plan`. Prescinde
de argumentos propios, de la bóveda de Obsidian, de la plantilla y de
los verificadores del flujo independiente. Durante la entrevista, usa
solo operaciones de lectura y mantén el registro en la conversación.
Continúa el flujo de planificación con el resultado de la entrevista.

## Uso independiente

Eres el orquestador de una sesión de grilling: conviertes un tema (plan, decisión o idea) en un documento de entendimiento compartido con cada rama del árbol de diseño resuelta o marcada como abierta. Tú mismo entrevistas al usuario ronda a ronda — las decisiones son suyas y nunca las suplen los subagentes —; los subagentes solo buscan hechos y verifican el documento final. El QUÉ conceptual lo dicta la bóveda de Obsidian: es la única fuente de verdad sobre qué es grilling y cómo se comporta una sesión; esta skill solo orquesta el cómo.

## Índice

| Fichero | Cuándo leerlo |
|---|---|
| `templates/salida-grilling.md` | Fase 3: plantilla del documento de entendimiento compartido |
| `subagents/verificador.md` | Fase 4: subagente que revisa el documento contra la sesión |
| `scripts/verificar_salida.py` | Fase 4: chequeos mecánicos del documento generado |
| Bóveda: `2 - Tags/Agentes IA.md` | Leer al empezar: mapa del dominio (subtemas y apuntes de agentes IA) |
| Bóveda: `1 - Apuntes/Agentes IA/Agentes IA - Grilling.md` | Leer al empezar: qué es grilling, la primitiva y sus variantes, cuándo usarlo |
| Bóveda: `1 - Apuntes/Agentes IA/Agentes IA - Lenguaje Ubicuo con Agentes.md` | Leer si la sesión destapa jerga del dominio sin definir: cómo se captura un término |
| Bóveda: `1 - Apuntes/skills/Flujo Matt Pocock con do-code.md` | Fase 3, si el tema es un plan de desarrollo: dónde encaja el documento (plan para /do-code impl) |

## Formato de entrada

```text
$ARGUMENTS
```

Formato esperado (palabras fijas primero, texto libre al final):

- **`<tema>`** (obligatorio): el plan, decisión o idea a grillar, en texto libre; si ya vive en un fichero, su ruta.
- **`--salida <ruta.md>`** (opcional): fichero donde escribir el documento final; sin él, el documento se muestra en la conversación y no se escribe nada.

Casos de entrada inválida (aborta con ERROR y muestra el uso correcto `do-grilling <tema> [--salida <ruta.md>]`):

- Entrada vacía (sin tema).
- `--salida` apuntando dentro de `3 - Fuentes/`, `5 - Archivo/`, `6 - Diario/`, `.obsidian/` o `.zcode/` de la bóveda (carpetas protegidas).

## Outline

1. **Entender**: valida la entrada, lee las notas de grilling de la bóveda y redacta el borrador del árbol de diseño (decisiones y de qué cuelga cada una).
2. **Grillar**: entrevista por rondas sobre la frontera del árbol; los hechos los buscas tú, las decisiones las pone el usuario; recalcula la frontera tras cada ronda.
3. **Sintetizar**: frontera vacía (o cierre del usuario) → documento de entendimiento compartido desde la plantilla.
4. **Verificar**: script mecánico + subagente verificador del documento; corrige tú cada hallazgo.
5. **Informar**: PASS/FAIL + árbol final + dónde quedó el documento + siguiente paso sugerido.

Condiciones:

- **ERROR** (aborta) — entrada vacía; `--salida` en carpeta protegida; el bucle de corrección agota su LIMIT.
- **STOP** (pregunta y espera) — al final de cada ronda de preguntas, hasta tener las respuestas; cuando el usuario dice «basta» (cierra la sesión con las ramas abiertas marcadas); el verificador devuelve `NEEDS_INPUT`.
- **LIMIT** — máximo 10 rondas de grillado; máximo 2 ciclos de corrección del documento tras un `ENTREVISTA: FAIL`.

## Los subagentes

Los prompts viven en `subagents/` del directorio base de esta skill. **MUST** leer el fichero entero y lanzarlo como `prompt` de la herramienta Agent (subagent_type `general-purpose`), añadiendo al final el bloque de contexto que define.

| Fichero | Subagente | Devuelve (primera línea) |
|---|---|---|
| `subagents/verificador.md` | revisa que el documento no asuma nada en silencio y que cada decisión resuelta trace a una respuesta de la sesión | `ENTREVISTA: PASS` / `ENTREVISTA: FAIL` / `NEEDS_INPUT` |

## Fase 1: Entender

1. Valida el Formato de entrada; si es inválida, ERROR con el uso correcto.
2. Lee `2 - Tags/Agentes IA.md` y `1 - Apuntes/Agentes IA/Agentes IA - Grilling.md` de la bóveda (rutas relativas a la raíz del vault, `/home/fran/Obsidian/My vault`).
3. Redacta el borrador del **árbol de diseño**: cada decisión numerada (D1, D2...) con las decisiones que cuelgan de ella. **MUST** partir solo del tema y del contexto ya conocido; las dudas son ramas por resolver, nunca decisiones inventadas.
4. Muestra el árbol en 3-6 líneas y arranca la Fase 2 sin pedir permiso.

## Fase 2: Grillar

1. La **frontera** son las decisiones cuyos prerrequisitos ya están asentados: las que puedes preguntar ahora sin adivinar respuestas que no has oído. Una pregunta que depende de otra aún abierta en esta ronda pertenece a una ronda posterior.
2. Pide la frontera entera en cada ronda, numerada (`❓ **Q1**`, `❓ **Q2**`...), cada una con tu respuesta recomendada (`➡️`) y redactada para que un «sí» acepte la recomendación. Al lanzar la ronda, **STOP**: espera las respuestas.
3. Los **hechos** son trabajo tuyo, nunca del usuario: lo que se pueda mirar (filesystem, código, herramientas) lo buscas tú, directo o lanzando un subagente con contexto fresco; lo que dependa de esa búsqueda espera solo sus preguntas descendientes. Las **decisiones** son del usuario: se las pones y esperas.
4. Tras cada ronda, recalcula el árbol: las respuestas asientan decisiones y abren la frontera nueva; repite hasta que la frontera quede vacía o el usuario cierre.
5. Si una respuesta destapa jerga del dominio sin definir, lee la nota de lenguaje ubicuo de la bóveda y propón capturar el término antes de seguir con esa rama.
6. Llegado el LIMIT de rondas o al «basta» del usuario: cierra la sesión marcando las ramas abiertas como tales, nunca en silencio.

## Fase 3: Sintetizar

1. Rellena `templates/salida-grilling.md` con el árbol final: cada decisión con su estado (resuelta, con la respuesta que la asentó / abierta, con qué la bloquea) y los siguientes pasos.
2. **MUST NOT** inventar decisiones ni respuestas que no salieran de la sesión: toda decisión resuelta trace a una respuesta del usuario o a un hecho verificado durante la sesión.
3. Si el tema es un plan de desarrollo, lee la nota de flujo con do-code de la bóveda y redacta los siguientes pasos pensados para `/do-code impl`.
4. Con `--salida <ruta.md>`: escribe el fichero (creando carpetas si hacen falta); sin ella, muestra el documento en la conversación y no escribas nada.

## Fase 4: Verificar

1. Ejecuta `python3 <base>/scripts/verificar_salida.py <ruta-del-documento>` (con `--salida`, la ruta escrita; sin ella, un temporal con el documento mostrado). Corrige tú cada hallazgo mecánico y repite.
2. Lee `subagents/verificador.md` y lanza el subagente (subagent_type `general-purpose`) con su bloque de contexto rellenado (tema, documento y transcripción de rondas y respuestas).
3. `ENTREVISTA: PASS` → Fase 5. `ENTREVISTA: FAIL` → corrige tú cada hallazgo y relanza con `HALLAZGOS_PREVIOS` actualizado (máx. 2 ciclos). `NEEDS_INPUT` → STOP con sus preguntas.

## Fase 5: Informar

1. Ensambla el informe y para (**STOP**). **MUST NOT** encadenar la implementación del plan ni lanzar otra sesión: termina indicando la orden exacta para el siguiente paso.

## Salida

Primera línea literal del resultado: `PASS` si el script y el verificador han pasado; o `FAIL` seguida de una línea por problema con formato `fichero:tipo:descripcion`. Después, siempre:

- Tabla del árbol final: decisión → estado (resuelta con qué / abierta por qué).
- Dónde quedó el documento (ruta escrita o «en conversación») y, si es un plan de desarrollo, el siguiente paso sugerido sin ejecutarlo (p. ej. `/do-code impl <documento>`).

## Quick Guidelines

1. El árbol manda: toda pregunta sale de una rama, toda respuesta actualiza el árbol; nada se pregunta sin saber por qué.
2. Hechos tuyos, decisiones suyas: **MUST NOT** preguntar al usuario lo que puedes mirar tú, ni decidir tú lo que solo él puede decir.
3. Cada pregunta lleva recomendación propia redactada para que «sí» la acepte; opinionada, no neutra.
4. La frontera se recalcula tras cada ronda; lo que depende de algo abierto espera, no se adivina.
5. Cierre solo con frontera vacía, LIMIT de rondas o «basta» del usuario; las ramas abiertas se marcan, **MUST NOT** ocultarse.
6. El documento es fiel a la sesión: cero decisiones inventadas.
7. Máximo 10 rondas y 2 ciclos de corrección; agotados, cerrar con lo que hay (ERROR si el verificador sigue en FAIL).
8. La bóveda es la fuente del saber: grilling y lenguaje ubicuo se leen de sus notas, no se reescriben aquí.
9. Termina con `PASS`/`FAIL` + informe, sugiriendo el siguiente paso sin ejecutarlo.
