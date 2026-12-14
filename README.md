# Transportes Levante

<img src="docs/identidad/logos/logo-horizontal.png" alt="Logo de Transportes Levante" width="380">

Proyecto del curso de Spec-Driven Development para una plataforma de transporte de mercancías por carretera.

En el proyecto participan Fran y Alicia.

## Documentación y planificación

La documentación vigente del proyecto está en [agents_wiki](https://github.com/fransogrt/transporte/blob/develop/agents_wiki/index.md);
las reglas para leerla y mantenerla están en la skill
`.agents/skills/wiki/SKILL.md`, que se carga antes de consultarla o
editarla. Las propuestas de cambio se guardan en `agents_plans/`, una
carpeta por proyecto planificado. `agents.config.json` declara ambas rutas y
`AGENTS.md` indica a los agentes cómo consultarlas.

Para preparar un cambio, usa `/do-plan`: la skill guarda los documentos
necesarios en `agents_plans/AAAA-MM-DD-nombre/` después de revisarlos
contigo. Para aplicar un plan guardado, usa `/do-plan-aplicar`; al terminar,
actualiza la wiki con el estado que haya quedado implementado.
