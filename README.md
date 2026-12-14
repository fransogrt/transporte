<p align="center">
  <img src="docs/identidad/logos/icono-app-192.png" alt="Logotipo de Transportes Levante" width="104">
</p>

<h1 align="center">Transportes Levante</h1>

<p align="center">Proyecto de Desarrollo de Aplicaciones Web (DAW) · Fran y Alicia</p>

Transportes Levante es una plataforma web para empresas que envían mercancías por carretera. Su objetivo es facilitar la estimación del precio y el plazo del envío antes de contratarlo, así como el seguimiento de la expedición hasta la entrega.

## Código del proyecto

- [Web pública](web/README.md) · Aplicación en Angular con la portada y el acceso al seguimiento de expediciones.
- [Backend](backend/) · API en Java con Spring Boot y Spring Modulith.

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
