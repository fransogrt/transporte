# Cómo trabajar en Transporte

**Nunca edites archivos ni hagas commits en `develop`.** Es la rama de
integración y solo recibe cambios mediante pull requests. Esta regla también
se aplica a los planes, la wiki y las propias instrucciones del proyecto.

## Empezar una tarea

- **Problema o tarea directa.** Usa [do-git-actions](.agents/skills/do-git-actions/SKILL.md)
  para buscar una issue abierta que cubra el encargo. Si falta, créala.
  Explica qué ocurre o qué se necesita, qué queda dentro y fuera del alcance
  y cómo se comprobará el resultado. Para implementar, sigue
  [do-code](.agents/skills/do-code/SKILL.md).
- **Petición de planificación.** Usa [do-plan](.agents/skills/do-plan/SKILL.md)
  para acordar el alcance y los criterios de aceptación. Al aprobarse el
  plan, crea o reutiliza su issue. Si se ha autorizado guardar el plan,
  escríbelo en la rama de esa issue. Cuando el usuario pida implementarlo,
  retómalo con [do-plan-aplicar](.agents/skills/do-plan-aplicar/SKILL.md).

Antes de editar, prepara o reutiliza la rama vinculada a la issue y su
worktree. Las ramas nuevas parten de `develop` y se nombran con el tipo de
trabajo y un nombre corto para la tarea, por ejemplo `fix/error-cotizacion`.
Comprueba en qué rama estás y revisa los cambios locales para preservar el
trabajo que ya haya allí.

Al empezar o retomar una tarea, ejecuta la operación `update` de
`do-git-actions` desde el worktree limpio de la issue, antes de editar.
Esta operación consulta `origin/develop` e incorpora los commits que
falten en la rama de trabajo. Si hay conflictos, resuélvelos en esa rama
antes de continuar.

## Cuándo hacer capturas

Al planificar y verificar, identifica qué diferencia verá la persona usuaria.
Solo prepara capturas si se espera un cambio visible (por ejemplo, un diálogo
nuevo o un cambio de espaciado) o si la persona usuaria las pide expresamente.
Tocar el frontend, las plantillas o los estilos no basta. Si solo se renombran
selectores o variables CSS conservando su efecto, basta con revisar el diff
y ejecutar las pruebas pertinentes, salvo petición expresa de capturas.

## Terminar y publicar

1. Revisa el diff frente a los criterios de la issue y ejecuta las
   comprobaciones que cubran el cambio. El `commit` de
   [do-git-actions](.agents/skills/do-git-actions/SKILL.md) conserva sus
   resultados fuera del repositorio, asociados al SHA que comprobó.
2. Actualiza la wiki si ha cambiado lo que describe. Si el usuario comunica
   cambios manuales después de la entrega, revisa los archivos afectados y
   actualiza las páginas correspondientes según el resultado real.
3. Registra el trabajo en commits atómicos. Incluye en cada commit las
   pruebas y la documentación que hagan falta para entender y verificar
   ese cambio. Mantén los cambios ajenos fuera del commit.
4. Cuando el usuario indique que se publique, repite `update`. Si incorpora
   novedades, vuelve a comprobar las partes afectadas. Abre o actualiza la PR desde la rama de
   trabajo hacia `develop`, vincúlala a la issue con `Fixes #N` y resume
   qué se cambió y cómo se comprobó. Esa misma operación publica en la
   pestaña Artifacts el informe `informe-verificacion`, asociado al SHA de
   la PR: reutiliza los resultados conservados que siguen siendo válidos y
   ejecuta las comprobaciones que falten sobre toda la PR. CI publica el
   suyo como `informe-verificacion-ci`. Esa comprobación se ejecuta una vez
   publicada la rama y es informativa: ni un fallo ni un informe sin
   publicar detienen la PR. Cuando corresponda según «Cuándo hacer capturas»,
   intenta capturar antes y después con el navegador de Orca, guarda las
   capturas fuera del repositorio y pásalas a `issue-finish`; si no puedes,
   explica el motivo. Instalar la extensión `gh-pr-artifact` para adjuntarlas
   exige permiso de la persona usuaria y es una autorización distinta de la
   de publicar.

## Consultar y mantener la wiki

Lee [agents.config.json](agents.config.json) para localizar la wiki (clave
`wiki`, por defecto `agents_wiki/`) y los planes (clave `planes`, por
defecto `agents_plans/`).

Antes de consultar o editar la wiki, carga la [skill wiki](.agents/skills/wiki/SKILL.md).
Empieza por su `index.md` y elige las páginas por su `description`. La wiki
describe el estado vigente. Si discrepa del código, comprueba el
comportamiento y corrige la página en el mismo cambio.

Registra cada decisión en el `ADR.md` de la parte o tema al que afecta.
Las decisiones comunes van en `comun/ADR.md` dentro de la wiki.

## Guardar y retomar planes

Los planes conservan el trabajo propuesto. Al continuarlos, crea un plan
nuevo y conserva los anteriores.

- **Ubicación.** Usa una carpeta `AAAA-MM-DD-slug/` por proyecto dentro de
  la carpeta de planes configurada. Guarda cada plan en un fichero Markdown
  y sus anexos, si los hay, en una subcarpeta con el nombre del plan sin
  `.md`.
- **Fuentes.** Incluye `description` en el frontmatter. Si el plan parte de
  otros documentos, añade `sources` con un objeto por fuente (`resource`
  obligatorio y `title` opcional). Sigue esa cadena al retomar el trabajo.
- **Documentación prevista.** El plan que se vaya a aplicar debe identificar
  en una sección de documentación las páginas de la wiki y los ADR que habrá
  que actualizar al ejecutarlo.
