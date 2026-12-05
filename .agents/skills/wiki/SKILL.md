---
name: wiki
description: >
  Reglas de la wiki del proyecto: dónde está, cómo está organizada y el
  formato de sus páginas, del índice, del glosario, de los temas y de las
  decisiones (ADR). Cargar esta skill SIEMPRE antes de leer o modificar la
  wiki, y siempre que haga falta saber algo del proyecto antes de buscarlo
  en el código. No leer ni escribir en la wiki sin haberla cargado.
---

# wiki

La wiki documenta el proyecto para que un agente (o una persona) que llega a
él entienda qué hace, cómo está construido y por qué, sin tener que
deducirlo del código. Es una carpeta normal de Markdown en castellano. La
fuente de todo lo que se escribe en ella es el código del proyecto.

## Dónde está

La carpeta de la wiki es la entrada `wiki` del `agents.config.json` de la
raíz del repositorio; si el fichero o la entrada no existen, es
`agents_wiki`. En lo que sigue, `<wiki>` es esa carpeta.

**Si `<wiki>` no existe, el proyecto no tiene wiki**: al leer, no hay nada
que leer y se sigue con la tarea; al escribir, se crea con la primera
página, junto con su `index.md`.

## Cómo está organizada

Lo que cuenta cada fichero se sabe por su carpeta y su nombre, sin abrirlo.

| Carpeta | Qué contiene |
|---------|--------------|
| `dominio/` | Intención: qué hace la aplicación, para quién y por qué. Una página por concepto del dominio y una por cada proceso que cruce varios conceptos. Aquí no se habla de código |
| Una por parte del proyecto | Lo técnico de esa parte: cómo está hecha y cómo se trabaja en ella. Se llama como se conoce a la parte (`front/`, `back/`, `app/`) |
| `comun/` | Lo técnico que es de todas las partes |

| Nombre | Qué es |
|--------|--------|
| `index.md` | La entrada de la wiki. Solo en la raíz |
| `glosario.md` | Las palabras propias de lo que hay en su carpeta. Como mucho uno por carpeta |
| `ADR.md` | Las decisiones de lo que hay en su carpeta. Como mucho uno por carpeta |
| `TEMA.md` | La entrada de un tema |
| Cualquier otro | Una página sobre un concepto, en minúsculas y con `-` entre palabras (`arquitectura.md`, `cuenta-bancaria.md`) |

`index.md`, `glosario.md`, `ADR.md` y `TEMA.md` son nombres reservados: no
se usan para otra cosa.

Un asunto se cuenta en una **página**; cuando no cabe en una, se convierte
en un **tema**: una carpeta con el nombre del asunto, varias páginas y un
`TEMA.md` que las presenta.

## Cómo se lee

- Se empieza por `<wiki>/index.md`. Con la `description` de cada línea se
  elige qué leer sin abrir ninguna.
- Antes de proponer o hacer un cambio en algo, se lee entero el `ADR.md` de
  su carpeta (y el de su tema, si lo tiene), para no repetir algo ya
  descartado.
- En un tema se entra siempre por su `TEMA.md`; sus páginas no se entienden
  sin él. Si tiene plantillas, ejemplos o scripts, se usan.
- Ante un término propio del proyecto, y al poner nombres en el código, se
  mira el `glosario.md` de su carpeta.
- Con `grep` se ven todas las descripciones sin abrir las páginas, también
  las de dentro de los temas: `grep -r --include=*.md "^description:" <wiki>/`
- La wiki cuenta solo cómo es ahora el proyecto y por qué. Lo que dice está
  vigente; no hay histórico (está en Git) ni planes: van en la carpeta
  `planes` de `agents.config.json` y la wiki nunca los enlaza ni los
  menciona.
- Si una página contradice al código, manda el código.
- Lo que ya está en el código no se copia en la wiki: no lista endpoints,
  componentes o ficheros que se consultan en él.

## Cómo se escribe

### Qué se documenta

- Qué hace la aplicación, para quién y con qué conceptos del dominio.
- Cómo está construida: arquitectura de cada parte, cómo se comunican,
  modelo de datos, convenciones.
- Por qué es así: decisiones tomadas y alternativas descartadas.
- Qué significan las palabras del proyecto.
- Cómo se compila, configura, arranca y despliega, y cómo se trabaja.

**Fuera:** lo que ya dice el código y se consulta en él; el histórico de
cambios; las instrucciones generales para agentes, que van en `AGENTS.md`;
los planes, que van en la carpeta `planes` de `agents.config.json` y no se
enlazan desde la wiki porque no se mantienen.

### En qué orden

Antes de tocar un fichero se decide todo, en este orden:

1. **Qué páginas**: qué hay que contar y de qué clase es cada cosa (de
   dominio, técnica, glosario o decisión). Antes de crear una, se mira en
   `index.md` si ya hay una que lo cuente: entonces se cambia esa. Si algo
   no cabe en una página, se decide aquí convertirlo en tema.
2. **El nombre de cada fichero.**
3. **La carpeta de cada fichero.** Una decisión va en el `ADR.md` de la
   carpeta de lo que decide; un término, en el `glosario.md` de la carpeta
   de lo que nombra.
4. **El contenido de cada fichero**, siguiendo su formato. Al terminar se
   actualiza `index.md`.

### Reglas al escribir

- Cuando algo cambia se reescribe la página que lo describe, sin entradas
  «antes era X, ahora es Y» ni nombres o rutas que ya no existen.
- Se cita el código con su ruta. Lo que no se pueda comprobar en el código
  no se afirma.
- Las páginas de `dominio/` no hablan de código.
- La regla que sale de una decisión se escribe también en la página que la
  aplica, citando el ADR por su número.
- Si una página contradice al código, se corrige la página. Si contradice a
  otra página, se corrigen las dos para que digan lo mismo.

## Formato de una página

Cada página, salvo `index.md`, empieza por un frontmatter que solo lleva su
`description`, y después su título:

```markdown
---
description: Una frase que dice qué contiene la página
---

# Título legible
```

- `description` dice qué contiene la página, no solo de qué trata: es lo
  que se lee para decidir si se abre. Es la misma frase que la acompaña en
  `index.md`; si cambia una, se cambia la otra.
- El frontmatter tiene que ser YAML válido: si la frase lleva `: ` o
  empieza por un carácter especial, va entre comillas.

## Rutas

- Con `/` inicial, parte de la raíz del repositorio
  (`/<wiki>/front/componente/TEMA.md`).
- Sin `/` inicial, parte de la carpeta del fichero que la contiene
  (`../comun/ADR.md`).
- Con un esquema, es una URL (`https://angular.dev/guide/signals`).
- Se usa la forma más corta y clara. Solo `[texto](destino)` es un enlace:
  los `[[wikilinks]]` no lo son.

## Glosario

Un `glosario.md` lleva el frontmatter de cualquier página, su título y
después un término por línea, en orden alfabético:

```markdown
---
description: Las palabras del proyecto y qué significan
---

# Glosario

- **Factura emitida**: la que ya tiene número. No se modifica; se corrige con una rectificativa.
- **Rectificativa**: factura que corrige una emitida y cita la factura que corrige.
```

- Solo las palabras con un sentido propio en el proyecto: «rectificativa»,
  sí; «endpoint» o «DTO», no.
- El código y lo que se escriba usan esos términos, con ese sentido, y no
  sinónimos. Si el código y el glosario no coinciden, se le dice al usuario
  en vez de cambiar uno de los dos sin más.

## Temas

Un tema es un asunto demasiado grande para una página, partido en varias
páginas dentro de una carpeta con su nombre. Va donde iría la página: en
`dominio/`, en la carpeta de su parte o en `comun/`.

- Su única entrada es `TEMA.md`. Lo primero tras el título es el índice de
  los ficheros del tema, cada uno con una frase de lo que contiene.
- Es cerrado: desde fuera solo se enlaza su `TEMA.md`; dentro, los ficheros
  se enlazan entre sí.
- En `index.md`, de cada tema solo su `TEMA.md`: nada más de su carpeta ni
  de sus subcarpetas.
- No contiene otros temas: ningún `TEMA.md` en sus subcarpetas.
- Sus decisiones van en su propio `ADR.md`.
- Subcarpetas opcionales: `templates/` (plantillas con huecos), `examples/`
  (cómo queda lo que hay que generar), `references/` (documentación de
  referencia), `scripts/` (si algo se puede hacer con un script, se hace con
  un script) y `assets/` (esquemas, imágenes).

## Decisiones (ADR)

Un `ADR.md` explica por qué algo es como es y qué se descartó, para no
volver a probarlo. Cada decisión es una sección con este formato:

```markdown
## ADR-01 · Título que dice la decisión

**Contexto:** qué problema había.
**Decisión:** qué se hace.
**Alternativas descartadas:** qué se probó o se pensó y por qué no.
**Consecuencias:** qué implica.
```

- **Solo es un ADR lo que no es obvio**: hubo una elección de verdad, con
  alternativas razonables, y un porqué que no se deduce del código.
- **Numeradas**: `ADR-01`, `ADR-02`… correlativas dentro del fichero y sin
  reutilizar el número. Así se citan desde otras páginas («ADR-03 de
  `back/ADR.md`»). Una decisión nueva va al final con el número siguiente.
- **El título dice la decisión, no el asunto**: «Las rutas usan hash», no
  «Rutas».
- **Todas vigentes**: si una cambia, se reescribe; si deja de valer, se
  quita. Nunca dos que se contradigan ni «antes era…».

## Índice

`<wiki>/index.md` es la entrada de la wiki y no lleva frontmatter. Empieza
con un título, un resumen del proyecto (qué es, para quién, carpetas
principales y tecnologías) y qué documenta la wiki; después lista todas las
páginas agrupadas por carpeta, una por línea, con su `description`. De cada
tema, solo su `TEMA.md`:

```markdown
# Wiki de <proyecto>

Resumen del proyecto.

## Común

- [Decisiones comunes](comun/ADR.md) — description de la página
- [Glosario](comun/glosario.md) — description del glosario
```

Al crear, mover o borrar una página, o al cambiar su `description`, se
actualiza `index.md`. Si no existe, se crea con el resumen sacado del
código; lo que no se pueda saber del código se pregunta.
