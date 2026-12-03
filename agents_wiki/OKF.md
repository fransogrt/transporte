---
type: esquema
description: Metadatos y organización de las páginas.
---

# Formato de la wiki

`agents_wiki/` es un conjunto de documentos Markdown organizado como un
bundle de Open Knowledge Format (OKF) 0.3. Su `index.md` es la entrada.
Las rutas entre páginas son relativas, de modo que la carpeta se puede mover
como una unidad.

Cada página, salvo los índices, empieza con frontmatter YAML:

```yaml
---
type: tecnico
description: Una frase que permita decidir si leer la página.
---
```

`type` indica qué contiene la página: `intencion` para producto y dominio,
`tecnico` para implementación y trabajo, `decision` para decisiones vigentes,
`glossary` para términos del proyecto, `tema` para la entrada de un asunto
amplio y `esquema` para las reglas de la propia wiki. `description` resume
la página y debe coincidir con la frase del índice.

El índice de la raíz lleva `okf_version`, `title` y `description`; los demás
índices no llevan frontmatter. Si un asunto necesita varias páginas, crea
una carpeta con `TEMA.md` de `type: tema` como entrada. Desde fuera del tema
se enlaza solo `TEMA.md`; sus páginas internas se enumeran allí y pueden
llevar `tags: [noindex]`.
