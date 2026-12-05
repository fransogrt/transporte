# Instrucciones del proyecto

Lee `agents.config.json` para localizar la wiki y los planes: la clave
`wiki` apunta a la carpeta de la wiki (por defecto `agents_wiki`) y la clave
`planes`, a la carpeta de los planes (por defecto `agents_plans`).

Antes de leer o modificar la wiki, carga la skill local
`.agents/skills/wiki/SKILL.md`: define dónde está, cómo está organizada y el
formato de sus páginas. Empieza por `index.md` y abre solo las páginas
pertinentes por su `description`. La wiki describe el estado vigente del
proyecto; si discrepa del código, comprueba el código y corrige la wiki en
el mismo cambio.

Registra las decisiones vigentes en el `ADR.md` de la parte o tema al que
afecten; si son comunes a todo el proyecto, usa `agents_wiki/comun/ADR.md`.

Los planes describen trabajo propuesto y no se mantienen: no son
documentación vigente. Van en `agents_plans/AAAA-MM-DD-slug/`, una carpeta
por proyecto con un fichero Markdown por plan y anexos opcionales en una
subcarpeta con el nombre del plan sin `.md`. El frontmatter de cada plan
lleva `description` y, cuando parte de otros documentos, `sources`: entradas
como objetos con `resource` obligatorio y `title` opcional. La cadena de un
plan la forman sus `sources` y los planes anteriores no se reescriben. El
plan que se va a aplicar lleva una sección de documentación con las páginas
y los ADR que habrá que actualizar al ejecutarlo. Sigue su cadena `sources`
cuando trabajes a partir de uno.
