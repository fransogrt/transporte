---
name: do-plan-aplicar
description: >
  Aplica un plan guardado por do-plan. Valida su cadena y vigencia, usa
  do-git-actions para preparar el trabajo, do-code para implementar y
  verificar, actualiza la wiki y vuelve a do-git-actions para publicar
  solo cuando esté autorizado.
---

# do-plan-aplicar

Coordina un plan de principio a fin. `do-git-actions` se ocupa del estado
Git y de la publicación; `do-code`, del código, las pruebas y la revisión;
esta skill conserva el contexto del plan y documenta el resultado en la
wiki. Carga cada skill antes de usarla y sigue su contrato. No sustituyas
una skill ausente por una secuencia improvisada de comandos.

## 1. Elegir el plan

Invoca `/do-plan-aplicar` sin argumentos.

Desde la raíz del proyecto, lee sus instrucciones y busca `agents.config.json`.
Usa su clave `planes` cuando esté configurada y `agents_plans/` como ruta
predeterminada. Lee la configuración como texto.

- Si la conversación identifica un único plan activo, usa ese plan.
- Si el contexto no identifica el plan, muestra los planes finales
  disponibles con su ruta y descripción y espera la elección. Un plan
  final es un plan al que ningún otro plan de la colección apunta en su
  `sources`. Puede tener decisiones pendientes.
- Si la carpeta está vacía o la ruta no identifica un plan, pide el
  archivo correcto o indica que primero hace falta guardarlo con `do-plan`.

## 2. Reconstruir el contexto y autorizar el alcance

Lee el plan seleccionado y recorre su cadena de `sources`. Las rutas de
archivo sin barra inicial se resuelven desde el plan que las declara. Las
que empiezan por `/` se resuelven desde la raíz del repositorio. Usa las
URL como fuentes de contexto. Lee también los anexos y páginas pertinentes.
Sigue recursivamente los planes declarados en `sources`, distingue
referencias repetidas de ciclos y comunica las referencias ausentes o
inaccesibles y los ciclos con su cadena. Si falta respaldo para parte del
alcance, resuelve ese problema antes de implementar esa parte.

Comprueba que la intención, los requisitos, las decisiones, los descartes,
los límites y los criterios de aceptación siguen siendo válidos. Registra
el estado inicial y los cambios locales; no los atribuyas a este trabajo.
Aprovecha los acuerdos previos de la conversación. Si una contradicción o
una decisión pendiente bloquea la ejecución, pide al usuario que la
resuelva.

Si el plan contiene la línea `**Aprobación previa:** <ámbitos>`, reconstruye y
comunica sus ámbitos efectivos canónicos (`decisions`, `save`, `plan` o
`ninguna`), junto con las revocaciones o limitaciones registradas. Esa
delegación solo acredita las decisiones, el guardado o la aprobación del plan
que declare: nunca autoriza su implementación ni ninguna operación Git,
publicación o despliegue.

Empieza cuando el alcance del plan elegido esté claro, las decisiones
bloqueantes estén resueltas y el usuario haya autorizado implementarlo.
Invocar `/do-plan-aplicar` sobre un plan ya identificado y aclarado
cuenta como autorización. Si el plan se elige o su alcance cambia después
de la invocación, confirma ese alcance cuando aún falte autorización.

## 3. Preparar Git con do-git-actions

Carga `do-git-actions` y usa su flujo de preparación antes de editar. Pásale
el repositorio, el plan elegido, el estado inicial, la rama base prevista y
las restricciones de Git del proyecto. Sigue su contrato para elegir o
crear la rama y el worktree de trabajo y para preservar cambios ajenos.
Reutiliza la issue y la rama preparadas al cerrar `do-plan` cuando existan;
si faltan, créalas antes de editar. No uses `develop` para el trabajo ni
para commits.
Registra la rama, el worktree y la base resultantes. Continúa desde ese
worktree y relee allí las instrucciones del proyecto. Si la skill aún no
existe, no ofrece esa preparación o falla, informa del bloqueo y detente
antes de editar. No hagas commit ni PR en esta fase.

En el worktree preparado, comprueba que el plan seleccionado, sus anexos y
las fuentes locales necesarias siguen disponibles y corresponden a la
cadena validada. Si no están, resuelve cómo incorporarlos antes de llamar
a `do-code`; no implementes desde una copia incompleta del plan.

## 4. Implementar y verificar con do-code

Carga `do-code` y usa su entrada `--plan <ruta-del-plan>` con la ruta del
plan en el worktree preparado. Entrégale la cadena de fuentes revisada,
el alcance autorizado, las decisiones vigentes y los criterios de
aceptación. `do-code` es el único responsable de implementar y revisar
el código conforme a su contrato; no dupliques su implementación, sus
dos subagentes de solo lectura ni sus ciclos de corrección. Su informe es
la entrada de la fase siguiente. Si falta la skill, informa del bloqueo
antes de editar.

Si `do-code` devuelve `NEEDS_INPUT` o `FAIL`, conserva el worktree y los
cambios parciales, informa de lo ocurrido y no publiques el resultado
como terminado. Si devuelve `PASS`, comprueba que su informe corresponde
al estado actual y continúa con la wiki. No reescribas los planes ni sus
anexos originales.

## 5. Actualizar la wiki con el resultado

Antes de leer o modificar la wiki, carga la skill local
`.agents/skills/wiki/SKILL.md`. Usa la ruta `wiki` de `agents.config.json`
cuando esté configurada y `agents_wiki/` como ruta predeterminada. Si
existe, lee su `index.md`, además de las páginas pertinentes. Usa el código
y el diff que han quedado, junto con el informe de `do-code`, para
actualizar las páginas afectadas, los ADR y el índice. Si `do-code` ya
modificó alguna página, revisa su contenido
en vez de sobrescribirla. Verifica los enlaces y que la wiki describa
solo el estado vigente, sin remitir a los planes.
Si el usuario ha añadido información o cambios manuales tras una entrega
anterior, compáralos con el código actual y recoge las novedades verificadas
en las páginas pertinentes sin pisar esos cambios.

Si falta la wiki o no se puede dejar coherente, registra qué documentación
queda pendiente y no presentes la ejecución como completa. Ejecuta las
comprobaciones de documentación pertinentes antes de finalizar Git.

## 6. Finalizar Git con do-git-actions y entregar

Vuelve a `do-git-actions` con el worktree, la base, el diff final, las
comprobaciones y el estado de la wiki. Sigue su contrato para revisar el
alcance, registrar el cambio y publicarlo cuando el usuario haya
solicitado esas acciones. No interpretes la autorización para implementar
como autorización automática para abrir un PR, hacer un merge o desplegar.
Si la finalización falla, conserva el worktree y comunica el estado real;
no repitas a ciegas una publicación de resultado incierto.

Al solicitar `commit`, exige un plan de commits atómicos. Cada commit debe
contener un único cambio coherente y completo, incluir las pruebas o
documentación inseparables de ese cambio y no mezclar trabajo ajeno ni
intenciones independientes. Usa mensajes Conventional Commits que cumplan
el esquema de `do-git-actions` (`tipo(scope): resumen`, con el `scope`
opcional) y comprueba que cada grupo de archivos corresponde solo a ese
mensaje. Si el diff no permite una separación atómica segura, vuelve a
`do-code` para desacoplarlo o deja el motivo explícito en el plan de
commits; no fuerces un commit amplio.

Entrega el plan ejecutado y su cadena, la rama y el worktree, el dictamen
de `do-code`, los cambios y pruebas, las páginas y ADR actualizados, las
desviaciones justificadas y las acciones de Git realizadas. Indica el PR
solo si existe y enumera cualquier criterio o publicación pendiente.
