---
description: Evidencias de verificación locales y de CI en artefactos Markdown de cada PR, vinculadas al SHA y con capturas cuando proceda.
sources:
  - resource: https://github.com/fransogrt/transporte/issues/84
  - resource: https://github.com/fransogrt/transporte/issues/82
  - resource: https://github.com/fransogrt/transporte/issues/83
  - resource: /AGENTS.md
  - resource: /.agents/skills/do-git-actions/SKILL.md
  - resource: /.github/workflows/ci.yml
  - resource: /agents_wiki/comun/flujo-git.md
  - resource: /agents_wiki/comun/calidad.md
  - resource: /agents_wiki/comun/ADR.md
  - resource: https://docs.github.com/en/pull-requests/how-tos/review-pull-requests/adding-artifacts-to-a-pull-request
  - resource: https://docs.github.com/en/pull-requests/reference/pull-request-artifacts
  - resource: https://docs.github.com/en/rest/pulls/artifacts
  - resource: https://github.com/github/gh-pr-artifact
---

# #84 · Evidencias de verificación en las PR

**Estado:** APPROVED. Contenido y guardado aprobados expresamente el 17 de diciembre de 2026.

**Aprobación previa:** ninguna

## Intención y contexto

Quien revisa una PR debe encontrar en Artifacts qué se comprobó y sobre qué commit, sin depender de un cuerpo de PR que se desfasa o de una sesión local. Mantener dos informes independientes: el del agente y el de GitHub Actions.

Base: `develop` en `65aaf7622e30d19979ca05d94a14c4cb43596aff`, con #83 y #82 integradas. Rama `feature/artefactos-pr`. En `.agents/skills/do-git-actions/scripts/git_flow.py`, `commit` valida una vez los archivos del plan antes de crear uno o más commits. `issue-finish` publica sin recoger esos resultados. `validation.py` selecciona las comprobaciones por rutas. El workflow CI ya ejecuta `ci-backend` y `ci-frontend` y verifica la ejecución de las dos clases de integración.

## Decisiones de la entrevista y alternativas descartadas

Todas APPROVED por respuesta expresa del usuario.

| ID | Decisión y motivo |
|---|---|
| D1 | Híbrido: reutilizar resultados válidos de `commit` y ejecutar al publicar lo que falte o esté obsoleto. Evita repetir siempre las pruebas o depender solo de resultados históricos. |
| D2 | Informativa: los fallos al comprobar en `issue-finish` aparecen en el informe sin bloquear la PR ni exigir otra confirmación. Permite revisar trabajo incompleto. Mantener los controles de `commit` y las condiciones de seguridad y fusión existentes. |
| D3 | Capturas semiautomáticas: el agente intenta obtener antes y después por pantalla con el navegador de Orca cuando hay cambios visuales. Si no puede, explica el motivo. Evitar depender de aportación manual o exigir capturas para publicar. |
| D4 | Informes detallados y legibles: resumen, SHA, origen, comandos, duración, resultados, recuentos, omisiones, errores relevantes, procedencia de resultados reutilizados y capturas. Enlaces al registro de Actions. Ni resumen sin diagnóstico ni logs completos. |
| D5 | Selección local por archivos modificados en toda la PR respecto a `develop`, no solo el último commit. CI realiza la verificación completa del backend y frontend. |
| D6 | Si CI no puede publicar en la PR, emitir advertencia y conservar el Markdown como artefacto descargable de Actions. Una advertencia sola perdería la evidencia. No alterar el resultado de las pruebas. |
| D7 | Instalación asistida: si se necesitan adjuntos y falta la extensión oficial `github/gh-pr-artifact`, solicitar permiso antes de instalarla. Si no se autoriza o no está disponible, publicar por REST e informar de la ausencia de adjuntos. No instalar automáticamente ni exigir instalación manual previa. |

## Tareas y criterios verificables

1. **T1 · Persistencia local.** Conservar fuera de los archivos versionados resultados estructurados de `commit`, asociados al estado realmente comprobado. No atribuir una ejecución a un SHA que no corresponda, incluidos planes de varios commits y cambios locales ajenos.
2. **T2 · Verificación selectiva.** En `issue-finish`, identificar SHA y alcance completo de la PR. Reutilizar únicamente resultados acreditados para ese estado y cobertura. Ejecutar las comprobaciones pertinentes faltantes o desactualizadas; contemplar cambios tras `update`. Una prueba fallida no debe impedir publicar la PR.
3. **T3 · Markdown.** Generar los informes según D4. Distinguir `PASS`, `FAIL`, `PENDING`, `BLOCKED`, `NOT_CONFIGURED` y `NOT_APPLICABLE` donde corresponda. Nunca indicar éxito sin ejecución ni inventar métricas. Si no se ejecutó ninguna comprobación y no hay capturas, omitir el artefacto. Excluir credenciales, secretos y datos sensibles.
4. **T4 · Evidencia visual.** Recopilar antes y después por pantalla, fuera de Git. Adjuntar las capturas disponibles y mostrarlas en Markdown según D3 y D7. Distinguir la autorización de instalación de la de publicación.
5. **T5 · Publicación local.** El plan de `issue-finish` debe listar la publicación del artefacto entre los efectos de su misma aprobación explícita. Al crear o actualizar la PR, publicar o actualizar `informe-verificacion` asociado al SHA publicado y comprobado. Republicar en cada nuevo push. Usar la API de artefactos de PR (`PUT /repos/{owner}/{repo}/pulls/{pull_number}/artifacts/{name}`, `type=generic`, `commit_oid`, `body`) o la extensión con adjuntos. Un fallo genera advertencia sin impedir crear o actualizar la PR.
6. **T6 · CI.** En PR, publicar `informe-verificacion-ci` con los resultados reales de ambos jobs, integración, fallos y enlaces, incluso si fallan las pruebas. Asociarlo al head de la PR y distinguir el estado probado por Actions si es un merge sintético. Usar `GITHUB_TOKEN` con permisos mínimos, sin secretos adicionales. Aislar la escritura del código no confiable y aplicar D6 ante falta de permisos u otro fallo. Mantener los resultados de los jobs y el comportamiento en push a `develop`.
7. **T7 · Pruebas y documentación.** Cubrir generación y llamadas de publicación sin acceder a GitHub, con dobles de prueba. Verificar reutilización válida e invalidación, selección de toda la PR, omisiones y fallos, ausencia de evidencia, capturas y extensión ausente, nuevo SHA, aprobación y degradación no bloqueante. Ejecutar `python3 -m unittest discover -s .agents/skills/do-git-actions/tests`, validar el workflow y comprobar la documentación. Tras autorización de publicación, verificar en la propia PR el SHA, informes, adjuntos cuando procedan y resultados de Actions. Separar evidencias locales y comprobaciones remotas pendientes.

## Documentación prevista

- `AGENTS.md`, «Terminar y publicar»: recogida de evidencia y publicación.
- `.agents/skills/do-git-actions/`: `SKILL.md`, `INSTALL.md`, `templates/pull-request.md` y `templates/execution-report.md`: comportamiento, requisitos, permisos, resultados, advertencias y enlaces.
- `agents_wiki/comun/flujo-git.md` y `agents_wiki/comun/calidad.md`: qué se publica, dónde se consulta y qué acredita cada origen. Actualizar `agents_wiki/index.md` si cambian las descripciones.
- `agents_wiki/comun/ADR.md`, propuesta ADR-13 · Publicar evidencias Markdown por commit y origen sin bloquear la PR. **Contexto:** los resultados locales se pierden y el cuerpo de la PR se desfasa. **Decisión:** informes independientes del agente y de CI asociados al SHA, con adjuntos disponibles y alternativa descargable para CI. **Alternativas descartadas:** HTML, informe único sin procedencia y exigir publicación para integrar. **Consecuencias:** cada push requiere renovar la evidencia; las limitaciones de permisos se comunican sin ocultar fallos de pruebas.

## Riesgos, dudas y límites

GitHub ofrece la funcionalidad en preview pública: cada cuenta debe activar Feature Preview → Pull Request Artifacts para ver la pestaña. Verificar compatibilidad, permisos y comportamiento real de adjuntos y API. No exponer información sensible en texto ni imágenes. Sin decisiones críticas pendientes. La prueba remota depende de la autorización explícita de publicación; instalar la extensión requiere permiso propio.

**Fuera de alcance:** HTML, cambios de rulesets, exigir artefactos como check, GitHub MCP Server e instalación de una skill global de agentes para artefactos. El plan no autoriza push, PR ni fusión.
