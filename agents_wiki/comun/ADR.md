---
description: Decisiones vigentes que afectan a todo el proyecto.
---

# Decisiones comunes

## ADR-01 · Retirar AI Code Review de la integración

**Contexto:** El workflow de revisión automática dependía de OpenCode, OmniRoute y Tailscale. Su ejecución podía quedar pendiente, cancelarse o devolver una respuesta incompleta, bloqueando PRs sin un resultado de revisión verificable.
**Decisión:** Retirar el agente, su configuración, el workflow y los scripts asociados. `develop` conserva la validación `validate-branch` de Branch Policy. El requisito `ai-review/quality-gate` se retira del ruleset de GitHub por separado, ya que el ruleset no se versiona mediante esta PR.
**Alternativas descartadas:** Seguir ampliando los tiempos y la lógica de particionado del revisor: aumentaría el coste y la complejidad sin resolver la dependencia del servicio externo.
**Consecuencias:** Las PR dejan de tener una revisión automática de código por IA. Las revisiones humanas y las demás comprobaciones configuradas siguen siendo responsabilidad del flujo de integración. La skill Git consulta los checks que GitHub exige en cada momento, sin depender de un estado de IA fijo.

## ADR-02 · Integrar mediante PR en tres ramas permanentes

**Contexto:** El proyecto tiene `develop`, `release` y `main`; `develop` es la rama predeterminada. Branch Policy valida las PR entre ellas y desde ramas de trabajo. Los rulesets activos permiten squash hacia `develop` y solo merge commit hacia `release` y `main`. El flujo de dos ramas de la referencia docente no corresponde a este repositorio.
**Decisión:** Las ramas de trabajo llegan a `develop` por PR y, cuando los rulesets lo permitan, se integran con squash. Las promociones son `develop → release → main` por PR y conservan la ascendencia. La skill impide commits y pushes directos a las ramas permanentes. Las ramas de trabajo se llaman `<tipo>/<slug>`, sin número de issue (ADR-09); una rama existente válida puede reutilizarse sin renombrarla, vinculando la PR al issue.
**Alternativas descartadas:** Merge local seguido de push directo y adopción del flujo docente de dos ramas: ambos contradicen las reglas solicitadas para este proyecto. Rebase de promoción: no conserva la ascendencia exigida.
**Consecuencias:** Los scripts deben detener la promoción si el método de merge es incompatible con los rulesets. Un issue no se cierra ni se marca `Done` hasta verificar su integración.

## ADR-03 · Consultar la wiki y delegar el análisis y la verificación en do-code

**Contexto:** Los cambios directos y los planes aprobados comparten reglas
del proyecto que conviene consultar antes de editar y comprobar al terminar.
**Decisión:** `do-code` recibe una tarea directa o un plan aprobado con un
paso opcional. Consulta la wiki local en cada ejecución y usa dos subagentes
de solo lectura para analizar el impacto y revisar el cambio. El agente
principal implementa y ejecuta las pruebas.
**Alternativas descartadas:** Hacer optativa la wiki dejaría su consulta
sujeta a cada ejecución. Delegar también la edición dificultaría mantener
el alcance y coordinar cambios sobre los mismos archivos.
**Consecuencias:** Cada ejecución identifica las fuentes aplicadas y deja
constancia de la verificación. El flujo requiere acceso a la wiki y
capacidad de delegación.

## ADR-04 · La wiki sigue el modelo docente actual y sus reglas viven en una skill local

**Contexto:** La documentación del proyecto necesita separar el estado vigente de las reglas que indican a los agentes cómo mantenerlo. El modelo docente identifica las páginas por su carpeta y nombre, sin metadatos de tipo ni normativa dentro de la wiki.
**Decisión:** La wiki sigue el modelo docente actual y sus reglas están en la skill local `.agents/skills/wiki/SKILL.md`, que se carga antes de leerla o modificarla. Las rutas de wiki y planes se declaran en `agents.config.json`.
**Alternativas descartadas:** Mantener normativa de agentes en páginas de la wiki duplicaría reglas y mezclaría instrucciones con documentación vigente. Instalar `agent-kit` y enlazar su skill global `k-wiki` se descartó en favor de versionar las reglas en este repositorio.
**Consecuencias:** El índice solo lista páginas vigentes y las skills del repositorio consultan la wiki cargando la skill local.

## ADR-05 · La aprobación previa se limita al ciclo de planificación

**Contexto:** La planificación pedía confirmaciones separadas para decisiones, guardado y aprobación del plan, incluso cuando la persona usuaria quería delegar esas decisiones desde el inicio.
**Decisión:** `do-plan --approve=decisions,save,plan` permite delegar explícitamente uno o varios de esos pasos durante una única planificación; `--approve-all` es el alias de los tres. Las decisiones se registran como delegadas y justificadas. La delegación no autoriza implementación, commits, PR, merge, publicación ni despliegue. Al cerrar el plan se prepara su issue y su rama con `do-git-actions` (ADR-10).
**Alternativas descartadas:** Suprimir todas las confirmaciones globalmente o reutilizar la delegación para Git: perderían el límite de alcance y debilitarían controles que dependen del estado actual y de GitHub.
**Consecuencias:** Quien prefiera revisar cada decisión conserva el comportamiento sin el argumento. Quien delegue el ciclo de planificación evita confirmaciones intermedias, pero debe autorizar por separado los cambios y publicaciones posteriores.

## ADR-06 · Dividir tareas por entregables y vincular issues nativamente

**Contexto:** Un único issue puede ocultar varios entregables independientes y una mención textual de otro issue no representa una dependencia ni enlaza necesariamente una PR en Development.
**Decisión:** El agente propone la división antes de crear issues cuando hay resultados verificables separados o dependencias reales. La conformidad con el desglose autoriza las operaciones de clase `directa` —crear issues y sus ramas— (ADR-08). Utiliza subissues, dependencias y labels existentes; las ramas nuevas de issue se crean vinculadas con `gh issue develop` para que GitHub relacione la PR. Las PR nuevas citan `Fixes #N` para que también queden vinculadas si la rama es antigua: GitHub cierra el issue tras integrarlas en `develop`; el agente solo lo marca Done al verificar la integración.
**Alternativas descartadas:** Crear issues automáticamente al detectar una tarea grande o inventar labels: el desglose y la taxonomía deben ser revisados. Sustituir relaciones nativas por menciones: no asegura que GitHub muestre el vínculo.
**Consecuencias:** Se crea el padre y los bloqueadores antes de sus dependientes; una recuperación parcial debe verificar lo creado antes de reintentar. Las PR antiguas sin palabra de cierre ni rama vinculada pueden necesitar asociación manual en GitHub.

## ADR-07 · Reutilizar ramas y worktrees al iniciar un issue

**Contexto:** Una rama puede existir antes que su issue o una creación remota puede completarse antes de fallar la preparación local. Exigir un checkout en `develop` y un nombre nuevo impide continuar ese trabajo.
**Decisión:** `issue-start` resuelve creación o reutilización a partir del estado comprobado. El plan incluye el issue, las referencias locales y remotas, la ruta registrada y el vínculo nativo observado. Una rama sin vínculo nativo sigue hacia una PR con `Fixes #N`; no se presenta esa alternativa como vínculo nativo de rama. `issue-finish` y `cleanup` verifican la relación de cierre de la PR.
**Alternativas descartadas:** Renombrar o recrear ramas para cumplir un patrón, y considerar un comentario como vínculo Development: lo primero introduce cambios innecesarios y lo segundo no acredita la relación.
**Consecuencias:** Se puede iniciar desde otro checkout y recuperar recursos existentes tras replanificar. Un worktree destino sucio o una selección ambigua siguen bloqueando la operación; las ramas candidatas se identifican por su vínculo Development (ADR-09). La implementación está en `.agents/skills/do-git-actions/scripts/git_flow.py`.

## ADR-08 · La aprobación se limita al push y a las operaciones destructivas

**Contexto:** La skill exigía aprobación explícita del usuario para toda operación, incluidas las recuperables (crear issues, iniciar ramas, commitear). Ese permiso constante penalizaba el trabajo diario sin proteger nada adicional: el plan ya revalida el estado antes de mutar.
**Decisión:** Cada plan clasifica su operación en `approval`: `directa` (branch-start, issue-create, issue-start, update, commit, recover) se ejecuta tras planificar sin esperar al usuario; `explícita` (issue-finish: push de la rama y PR) y `reforzada` (cleanup, publish, con backup y doble confirmación) presentan el plan y esperan aprobación. Crear una issue desde `develop` u otra rama permanente encadena `issue-create` + `issue-start`: la rama nace de `develop` y el trabajo ocurre en su worktree, porque en `develop` no se comitea directamente.
**Alternativas descartadas:** Aprobación explícita para toda mutación: pedía permiso de más sin añadir seguridad. Eliminar toda aprobación: publicar en el remoto y borrar ramas merecen una pausa deliberada.
**Consecuencias:** El `approvalId` se conserva como revalidación interna contra cambios de estado, no como petición al usuario. El único momento en el que el flujo pide permiso para publicar trabajo es el push.

## ADR-09 · Las ramas de issue prescinden del número y se asocian por Development

**Contexto:** Los nombres `<tipo>/<N>-<slug>` incrustaban el número del issue en la rama, y la asociación issue–rama se deducía de ese patrón numérico. El número aportaba ruido en el nombre y la deducción fallaba con ramas renombradas o antiguas.
**Decisión:** Las ramas de trabajo se llaman `<tipo>/<slug>`, sin número. La asociación con el issue la acredita el vínculo Development creado por `gh issue develop` (que además reutiliza una rama ya vinculada) o el `Fixes #N` de la PR. `issue-start` descubre candidatas listando las ramas vinculadas del issue, no por patrón del nombre.
**Alternativas descartadas:** Mantener el número en el nombre: duplicaba información que GitHub ya relaciona y obligaba a checks de nombre ajeno al issue. Nombrar por Development sin verificar el repositorio: un vínculo de otro remoto no se considera válido.
**Consecuencias:** Renombrar una rama vinculada rompe el vínculo; para renombrar se crea la rama nueva vinculada desde `develop` y se elimina la anterior. La verificación de pertenencia deja de depender del nombre y pasa a depender del estado de GitHub.

## ADR-10 · Cada encargo se prepara en una issue y una rama de trabajo

**Contexto:** Las tareas directas ya podían crear issue y rama, pero un plan especificado terminaba sin issue y podía guardarse en `develop`. Los cambios manuales posteriores del usuario podían dejar la wiki desactualizada.
**Decisión:** Una tarea directa reutiliza o crea una issue con alcance y criterios antes de editar. En `do-plan`, primero se acuerda el contenido; al cerrar el plan se prepara su issue y la rama vinculada antes de guardar sus archivos, sin iniciar la implementación. Todo trabajo y commit ocurre en `<tipo>/<slug>`; `develop` solo recibe PR. Cada commit contiene un cambio coherente y completo. El PR se abre cuando lo indique el usuario, con la aprobación del flujo Git. Cuando el usuario aporte información o ediciones manuales, el agente comprueba el estado real y actualiza la wiki afectada en la rama.
**Alternativas descartadas:** Guardar planes o editar tareas en `develop` y registrar la issue solo al publicar: perderían la trazabilidad desde el comienzo y expondrían commits directos a la rama de integración.
**Consecuencias:** La planificación obtiene una rama aunque no implemente. `do-plan-aplicar` reutiliza su issue y worktree; la wiki se revisa de nuevo tras aportaciones manuales antes del siguiente commit o PR.

## ADR-11 · Sincronizar con develop al empezar y antes de publicar

**Contexto:** Una rama reutilizada puede estar atrasada, y otras PR pueden integrarse mientras la tarea sigue abierta.
**Decisión:** Ejecutar `update` al iniciar o retomar el trabajo y antes de publicar. Incorporar el `develop` remoto mediante merge en la rama de la issue.
**Alternativas descartadas:** Esperar hasta la PR retrasa la detección de incompatibilidades. Rebasar una rama ya compartida reescribiría su historial.
**Consecuencias:** Los conflictos se resuelven y los cambios se verifican en la rama de trabajo. La comprobación cubre la versión de `develop` consultada en ese momento.

## ADR-12 · Ejecutar las pruebas en CI en cada PR hacia `develop` sin exigir el check

**Contexto:** Las pruebas solo se ejecutaban en la máquina de quien commitea, así que la PR no tenía evidencia propia de ejecución. Sin las variables de la base de pruebas, `mvn verify` omite la integración y el build sigue siendo correcto ([Persistencia](../backend/persistencia.md)). ADR-01 retiró la revisión automática porque una ejecución pendiente o sin resultado verificable bloqueaba PR. Exigir un check es un cambio manual en el ruleset de GitHub, que no se versiona.
**Decisión:** El workflow CI (`.github/workflows/ci.yml`) ejecuta en cada PR hacia `develop` y en cada push a `develop` dos jobs independientes de pruebas, `ci-backend` y `ci-frontend`: `mvn verify` con Java 25 y un MariaDB desechable del runner, y `npm ci`, `npm run test` y `npm run build`. Cada uno es un check en la PR, tiene un tiempo máximo, no usa secretos del repositorio y no depende de servicios externos al runner, aparte de descargar dependencias. Las credenciales de MariaDB son valores efímeros escritos en el propio workflow, legibles por quien acceda al repositorio. El job de backend falla si `CatalogIntegrationTest`, `CatalogCommitIntegrationTest` o `CatalogDevProfileIntegrationTest` quedan omitidas. Este cambio no impone el check: el ruleset de `develop` sigue exigiendo solo `validate-branch`. Exigirlo queda pendiente de la persona usuaria, que decidirá cuando el workflow haya pasado por varias PR sin falsos positivos.
**Alternativas descartadas:** Exigir el check en el mismo cambio: un falso positivo bloquearía PR antes de que nadie hubiera validado el workflow, el mismo fallo que motivó retirar la revisión automática (ADR-01). Un único job para las dos partes: un fallo ocultaría el resultado de la otra. Filtrar por rutas: dejaría PR sin evidencia propia de ejecución. Arrancar MariaDB como servicio del job: no se reproduce en local con la misma orden y su estado de salud queda implícito; se prefirió un paso `docker run` con comprobación de salud explícita, que se puede ejecutar tal cual en local.
**Consecuencias:** Una PR con CI en rojo, o antes de que CI termine, puede integrarse si nadie lo comprueba: la skill Git solo comprueba los checks que GitHub exige en cada momento (ADR-01), así que quien revisa mira los checks de CI antes de pedir la integración. Los valores efímeros de MariaDB solo sirven a la ejecución que los crea y no protegen ningún dato. La evidencia de cada PR es el resultado de los dos checks y su registro en GitHub Actions, que el informe de CI recoge (ADR-13).

## ADR-13 · Publicar la evidencia de verificación como informes Markdown de la PR, sin bloquearla

**Contexto:** Los resultados de las comprobaciones locales solo aparecían en el informe de ejecución del agente, que se pierde al cerrar la sesión, y en el cuerpo de la PR, que se desfasa con cada push. [Calidad y pruebas](calidad.md) exige una evidencia de ejecución para cada práctica y quien revisa necesita saber qué se comprobó y sobre qué commit. GitHub ofrece los artefactos de pull request en vista previa pública: Markdown asociado a un commit, adjuntos solo mediante la extensión `gh-pr-artifact` y una lista que por defecto muestra solo la cabecera vigente.
**Decisión:** Cada PR lleva dos informes Markdown independientes, asociados al commit que comprobaron. `issue-finish` publica `informe-verificacion` desde la máquina de quien desarrolla: reutiliza los resultados que `commit` o una publicación anterior conservaron mientras las rutas de cada comprobación no hayan cambiado hasta la cabecera, y ejecuta las demás sobre todos los archivos de la PR. Un resultado fallido no se reutiliza: se repite en la siguiente publicación. Su publicación forma parte de la misma aprobación explícita que el push, y sus comprobaciones se ejecutan una vez publicada la rama: son informativas, no condicionan la PR y `--merge` conserva sus condiciones. En CI, el informe `informe-verificacion-ci` se genera y se publica en dos jobs separados. `ci-informe` ejecuta el generador, que es código de la PR igual que las pruebas, y por eso su token es de solo lectura y no deja credenciales persistentes: solo escribe el Markdown y lo conserva como artefacto descargable de la ejecución. `ci-publicacion` es el único job que puede escribir en la PR: no comprueba el repositorio, así que no ejecuta código de la PR, y se limita a descargar ese artefacto y entregarlo como dato con pasos fijos que toman el número de PR y los SHA de cabecera y base del evento, comprueban que la PR sigue abierta con esa cabecera y esa base y lo asocian a la cabecera probada. Un fallo en cualquiera de los dos es una advertencia: nunca impide crear ni actualizar la PR ni altera el resultado de las pruebas, y el Markdown queda siempre como artefacto descargable de la ejecución. Las capturas de un cambio visual se adjuntan solo con la extensión instalada, que exige una autorización propia; sin ella el informe se publica por la API REST y avisa de la ausencia de adjuntos. Si no se ejecutó ninguna comprobación y no hay capturas, no se publica un informe vacío.
**Alternativas descartadas:** Informes HTML: en la vista previa sus scripts no se ejecutan de forma fiable. Un único informe sin procedencia: ocultaría que el resultado local y el de CI acreditan cosas distintas. Exigir el informe para integrar: un fallo de permisos o de la vista previa bloquearía PR por una causa ajena a su código, el mismo problema que retiró la revisión automática (ADR-01). Mantener el detalle en el cuerpo de la PR: se desfasa con cada push. Ejecutar las comprobaciones siempre al publicar, o solo en `commit`: lo primero repite pruebas ya acreditadas y lo segundo deja sin evidencia las ramas commiteadas sin la skill. Generar y publicar el informe de CI en un mismo job con el token de escritura: ejecutaría el código de la PR con ese token. Tomar el generador de la revisión base: privaría del informe a la PR que lo introduce o lo modifica, y ya no hace falta porque el generador corre con un token de solo lectura.
**Consecuencias:** Cada publicación renueva la evidencia. Las limitaciones de permisos o de la vista previa se comunican sin ocultar fallos de pruebas. El informe local acredita el entorno de quien lo ejecuta y el de CI un merge sintético de la cabecera; ambos se leen junto al commit que describen. El generador del informe de CI viaja con el workflow en la revisión de la PR, así que sus cambios se prueban en la PR que los introduce, sin permiso de escritura. El job de publicación no ejecuta ese código ni lee el contenido del informe: corre en modo aislado, toma el artefacto fuera del directorio de trabajo y solo emite avisos de texto fijo, de modo que ni un módulo plantado en el artefacto ni el texto de una respuesta de la API se ejecutan o se difunden desde el proceso con el permiso de escritura; su única acción se fija por commit y no por etiqueta, y se actualiza a mano al revisar cada versión nueva. Lo único que sale de esa revisión es el propio workflow, como en todo evento `pull_request`, de modo que quien puede cambiar el workflow de una PR sigue controlando sus permisos. Una ejecución cancelada no genera ni publica informe. Una PR desde una bifurcación externa recibe por defecto un token de solo lectura y su informe queda como artefacto descargable. El agente debe pedir permiso aparte para instalar la extensión cuando haya capturas.
