---
name: do-plan-implementar
description: >
  Aplica un plan guardado por do-plan. Elige el plan, revisa su cadena de
  fuentes y su vigencia, llama a do-code para implementar y verificar
  el alcance autorizado y actualiza la wiki existente.
---

# do-plan-implementar

## 1. Elegir el plan

Invoca `/do-plan-implementar` sin argumentos.

Desde la raíz del proyecto, lee sus instrucciones y busca `agents.config.js`.
Usa su clave `planes` cuando esté configurada y `agents_plans/` como ruta
predeterminada. Lee la configuración como texto.

- Si la conversación identifica un único plan activo, usa ese plan.
- Si el contexto no identifica el plan, muestra los planes finales
  disponibles con su ruta y descripción y espera la elección. Un plan
  final es un archivo con
  `type: plan` al que ningún otro plan de la colección apunta en `sources`.
  Un plan final puede tener decisiones pendientes.
- Si la carpeta está vacía o la ruta no identifica un plan, pide el archivo
  correcto o indica que primero hace falta guardar un plan con `do-plan`.

## 2. Reconstruir el contexto y confirmar el inicio

Lee el plan seleccionado y recorre su cadena de `sources`. Las rutas de
archivo sin barra inicial se resuelven desde el plan que las declara. Las
que empiezan por `/` se resuelven desde la raíz del repositorio. Usa las URL
como fuentes de contexto. Lee también los anexos y páginas pertinentes.
Sigue recursivamente los archivos con `type: plan`, distingue las referencias
repetidas de los ciclos y comunica las referencias ausentes o inaccesibles
y los ciclos con su cadena. Si un problema deja sin respaldo parte del
alcance, resuélvelo antes de implementar esa parte.

Comprueba que la intención, los requisitos, las decisiones, los descartes,
los límites y los criterios de aceptación siguen siendo válidos en el
repositorio actual. Revisa los cambios locales antes de editar. Aprovecha
los acuerdos previos de la conversación. Si una contradicción o una
decisión pendiente bloquea la ejecución, pide al usuario que la resuelva.

Empieza a programar cuando el alcance del plan elegido esté claro, las
decisiones que lo bloquean estén resueltas y el usuario haya autorizado
implementar ese alcance. Invocar `/do-plan-implementar` sobre un plan ya
identificado y aclarado cuenta como autorización. Si el plan se elige o
su alcance cambia después de la invocación, confirma el alcance antes
de programar cuando aún falte esa autorización.

## 3. Implementar y verificar con do-code

Carga la skill `do-code` disponible en el entorno y activa su flujo de
implementación siguiendo el formato de su propia definición. Pásale el
plan seleccionado, la cadena de fuentes revisada, el alcance autorizado,
las decisiones vigentes y los criterios de aceptación. Sigue `do-code`
para implementar y verificar el cambio. Si falta esa skill, informa del
bloqueo antes de editar código.

- Implementa el alcance confirmado respetando las convenciones del proyecto
  y preservando los cambios locales ajenos. Si una adaptación técnica mantiene
  la intención, las decisiones y los criterios de aceptación, aplícala y
  registra su motivo. Si cambia un requisito, un criterio o una decisión
  aprobada, acláralo con el usuario antes de aplicar ese cambio.
- Ejecuta las pruebas y comprobaciones pertinentes para los criterios de
  aceptación. Corrige los fallos causados por tus cambios y repite las
  comprobaciones afectadas. Registra cualquier comprobación que quede
  pendiente y su motivo.
- Revisa el diff, incluidos los archivos nuevos y la documentación, contra
  el alcance y los criterios de aceptación. Conserva los planes y anexos
  originales como registro de lo acordado.

## 4. Documentar y entregar

Si existe la wiki indicada en `agents.config.js`, lee primero su `index.md`,
`wiki-read.md`, `wiki-update.md` y `OKF.md`. Usa su estructura y convenciones
para actualizar las páginas afectadas, los ADR pertinentes y el índice según
los cambios reales. Si falta la carpeta, deja pendiente la documentación
que requiera la wiki. Mantén el trabajo sobre la wiki existente y los
documentos que el plan incluya expresamente en su alcance.

Entrega un resumen con el plan ejecutado, los cambios realizados, las
pruebas ejecutadas y su resultado, las desviaciones y su motivo, y el
trabajo pendiente. Señala qué criterios quedan sin verificar y qué los
condiciona.
