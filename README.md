# transporte

La documentación vigente del proyecto está en [agents_wiki](agents_wiki/index.md).
Las propuestas de cambio se guardan en `agents_plans/`, una carpeta por
proyecto planificado. `agents.config.js` declara ambas rutas y `AGENTS.md`
indica a los agentes cómo consultarlas.

Para preparar un cambio, usa `/do-plan`: la skill guarda los documentos
necesarios en `agents_plans/AAAA-MM-DD-nombre/` después de revisarlos contigo.
Para ejecutar un plan guardado, usa `/do-plan-implementar`; al terminar,
actualiza la wiki con el estado que haya quedado implementado.
