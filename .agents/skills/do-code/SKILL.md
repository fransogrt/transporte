---
name: do-code
description: >-
  Planifica brevemente, implementa y verifica un cambio de código autorizado.
  Úsala para una petición directa de programación o para ejecutar una tarea
  de un plan aprobado que recibe de otro flujo.
---

# do-code

## Delimitar el cambio

- En una petición directa, toma como entrada el resultado que pide el usuario
  y sus restricciones. Si recibes una tarea de un plan aprobado, usa su alcance,
  fuentes revisadas, decisiones vigentes y criterios de aceptación.
- Lee las instrucciones del repositorio y revisa los cambios locales, los
  puntos de entrada y las comprobaciones existentes que toquen el cambio.
- Para una tarea directa, carga `do-git-actions`, busca o crea su issue y
  prepara la rama vinculada y el worktree antes de editar. Para un plan
  recibido de `do-plan-aplicar`, verifica la issue y el worktree preparados
  por ese flujo. Nunca edites ni hagas commits en `develop`.
- Si falta una decisión que cambiaría el comportamiento esperado o el alcance,
  plantea la pregunta concreta antes de editar la parte afectada. Para una
  decisión técnica reversible, sigue las convenciones del proyecto y comunica
  la suposición si afecta al resultado.

## Plan corto e implementación

1. Antes de editar, identifica el comportamiento esperado, las partes del
   código que necesitas tocar y cómo comprobarás el resultado. Si ya hay un
   plan aprobado, concreta solo los pasos de la tarea en curso.
2. Implementa el cambio por los puntos de entrada habituales. Reutiliza el
   código y las convenciones del repositorio y conserva los cambios locales
   ajenos. Si aparece una incompatibilidad con un requisito acordado, resuelve
   esa decisión antes de cambiarlo.
3. Ejecuta las comprobaciones del proyecto que cubran el comportamiento
   cambiado. Amplía la verificación cuando el cambio afecte a varios flujos.
   Corrige los fallos causados por el cambio y repite las comprobaciones
   afectadas.
4. Revisa el diff y los archivos nuevos frente al alcance y los criterios
   acordados. Indica qué cambió, qué verificaste y con qué resultado, y qué
   quedó pendiente con su motivo.

## Entradas, wiki y delegación

Las siguientes fases se integran en el flujo anterior. Completa la consulta
de la wiki y el análisis delegado antes de editar. Delega la verificación
después de ejecutar las comprobaciones y antes de entregar.

### Argumentos

- `--tarea "<descripción>"` para un cambio directo. El texto libre de una
  petición directa equivale a este argumento.
- `--plan <ruta>` para un plan aprobado. Resuelve la ruta desde la raíz del
  repositorio. Usa el alcance, los criterios y la cadena de `sources`
  revisada que entrega `do-plan-aplicar`. Revisa cualquier fuente
  pendiente que afecte al alcance antes de editar.
- `--paso "<identificador>"` restringe la ejecución a un paso del plan
  identificado por su identificador o título exacto. Requiere `--plan`.

Usa una sola entrada principal. Aclara cualquier combinación incompatible
o paso ambiguo antes de editar.

```text
$do-code --tarea "Implementar el cálculo de expediciones dentro de una provincia"
$do-code --plan agents_plans/calculo-expediciones.md --paso "ruta-provincial"
```

### Wiki obligatoria

Antes de leer o modificar la wiki, carga la skill local
`.agents/skills/wiki/SKILL.md`. Lee `agents.config.json` como texto y
localiza la wiki con la clave `wiki`; usa `agents_wiki/` si no está
configurada. Empieza por su `index.md` y abre las páginas pertinentes.
Extrae reglas y decisiones aplicables con sus rutas. Si la wiki no es
accesible, informa del bloqueo antes de editar. Si discrepa del código,
comprueba el código.

Si falta una regla de producto o técnica, consulta el
[enunciado de Transporte](https://logongas.es/doku.php?id=clase:daw:daw-proyecto:aplicaciones:transporte)
o los [requisitos no funcionales](https://logongas.es/doku.php?id=clase:daw:daw-proyecto:aplicaciones:requisitos-no-funcionales)
y atribuye cada regla a su fuente. En la entrega indica qué páginas de la
wiki consultaste y qué aplicaste de ellas. Si el cambio deja documentación
vigente desactualizada, corrígela siguiendo la skill de la wiki. Cuando
ejecutes un plan, coordina esa actualización con `do-plan-aplicar`.
Si el usuario incorpora información nueva o modifica archivos manualmente
después del trabajo del agente, comprueba los cambios efectivos, conserva
su autoría y actualiza las páginas de wiki afectadas en la rama de trabajo.

### Subagentes

1. Antes de implementar, delega el [análisis de impacto](subagents/analista.md)
   con el alcance, los criterios y las fuentes consultadas. Revisa el informe.
2. Después de las pruebas, delega la [verificación](subagents/verificador.md)
   con el alcance, los criterios, las fuentes, el diff y los resultados.
   Resuelve los hallazgos aplicables y vuelve a comprobar lo corregido.

Ambos roles trabajan en solo lectura. El agente principal edita y ejecuta
las pruebas. Si el entorno no permite delegar, informa del bloqueo antes
de editar.

## Informe terminal

Al terminar, entrega un único informe para `do-plan-aplicar` o para quien
solicitó la tarea. Su **primera línea** debe ser literalmente uno de estos
tres valores, sin título, prefijo ni texto adicional: `PASS`, `NEEDS_INPUT`
o `FAIL`. El resto del informe explica el dictamen con evidencia; no uses
`PASS` para un resultado parcial.

- `PASS`: el alcance autorizado está completado y todos los criterios de
  aceptación y comprobaciones obligatorias aplicables han sido superados.
  No quedan fallos atribuibles al cambio ni hallazgos bloqueantes sin
  resolver. Una comprobación obligatoria no ejecutada o un criterio sin
  verificar impide `PASS`. Este estado no implica commit, PR, publicación
  ni que la actualización posterior de la wiki por `do-plan-aplicar` esté
  terminada.
- `NEEDS_INPUT`: una decisión, aclaración o autorización del usuario
  cambiaría el alcance o el comportamiento esperado. Formula las preguntas
  concretas, indica qué queda detenido y detén de forma segura la parte
  afectada hasta recibir respuesta. No lo uses para fallos técnicos.
- `FAIL`: un fallo técnico, una verificación fallida o un bloqueo operativo
  impide completar o comprobar el alcance y no se resuelve con una respuesta
  sobre requisitos. Incluye diagnóstico, evidencia y pasos de recuperación
  posibles; no conviertas una prueba fallida en `PASS` por haberla informado.

Tras la primera línea, incluye siempre, de forma explícita:

1. Alcance ejecutado, plan y paso si los hay, y estado de cada criterio de
   aceptación, incluidos los no verificados y su motivo.
2. Rama y worktree del estado informado; archivos cambiados y cambios
   parciales, distinguiendo lo realizado aquí de los cambios preexistentes.
3. Fuentes y páginas de wiki consultadas, reglas aplicadas y documentación
   modificada o pendiente.
4. Comprobaciones ejecutadas con comando y resultado; comprobaciones no
   ejecutadas con su motivo.
5. Resultado del análisis de impacto y de la verificación delegados,
   hallazgos resueltos y pendientes, con su impacto sobre los criterios.
6. Siguiente acción necesaria: continuar con la wiki, responder preguntas
   concretas o recuperar el bloqueo, según corresponda.

En `NEEDS_INPUT` y `FAIL`, conserva el worktree y todos los cambios
parciales; ninguno de esos estados autoriza publicar el trabajo como
terminado. El informe debe corresponder al estado actual que recibirá
`do-plan-aplicar`, no a un diff anterior a las correcciones.
