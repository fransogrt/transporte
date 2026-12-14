---
name: do-plan
description: >
  Usar cuando el usuario pida planificar un proyecto o cambio de software
  antes de implementarlo. Analiza requisitos, entrevista con do-grilling,
  valida decisiones y prepara un plan revisable.
---

# do-plan

## 1. Objetivo

Definir de manera colaborativa, exhaustiva y verificable
el proyecto antes de comenzar su implementación.

El usuario es el responsable de aprobar las decisiones, salvo las que
delegue explícitamente mediante `--approve=decisions` o `--approve-all`.
El agente actúa como analista funcional, arquitecto de
software y asesor técnico.

La planificación debe seguir la metodología
Spec-Driven Development (SDD).

## 1.1. Aprobación previa opcional

El usuario puede delegar de forma explícita las aprobaciones propias de una
planificación al invocar la skill:

```text
/do-plan --approve=decisions,save,plan <encargo>
# o, como alias de esa lista completa:
/do-plan --approve-all <encargo>
```

`--approve` acepta solo `decisions`, `save` y `plan`, separados por comas sin
repeticiones ni valores vacíos. Rechazar un valor desconocido, repetido o una
combinación de `--approve` y `--approve-all` antes de empezar. `--approve-all`
equivale a `--approve=decisions,save,plan`.

Cada ámbito cubre únicamente la ejecución actual de `do-plan`:

- `decisions`: resolver las decisiones delegadas al agente;
- `save`: guardar el plan y sus anexos en la ruta anunciada;
- `plan`: marcar como APPROVED el plan resultante si no quedan decisiones
  críticas pendientes.

El agente debe repetir el alcance de esta delegación al comenzar y registrarlo
en el plan, junto con las decisiones tomadas como `DELEGATED` y su
justificación. El usuario puede revocarla o limitarla en cualquier momento:
registrar el cambio y actualizar el ámbito efectivo del plan. Sin el ámbito
correspondiente se mantiene el flujo de aprobaciones explícitas de esa fase.

Esta opción no autoriza implementar, hacer commits, pushes, PR, merges,
publicaciones ni despliegues. Al cerrar el plan se prepara su issue, rama y
worktree según el flujo obligatorio del proyecto; `do-git-actions` rige
esas operaciones.

## 2. Restricciones obligatorias

Activar `do-plan` solo cuando el usuario pida planificar o invoque la
skill. Durante toda su ejecución, aplicar las restricciones siguientes
con independencia del modo de la sesión. Si el cliente dispone de modo
Plan, respetar además sus límites; la skill no puede activarlo ni
depende de él para impedir acciones de implementación.

- Usar herramientas para leer e investigar el proyecto y las fuentes; al
  cerrar el plan, usar `do-git-actions` para su issue y rama.
- Pensar, preguntar, contrastar opciones y redactar el plan.
- Escribir únicamente el plan y sus anexos en la carpeta de planes
  indicada en la sección 8, tras autorización explícita o con el ámbito
  `save` delegado, y siempre en la rama de trabajo.
- No implementar código ni ejecutar tareas del plan.
- No modificar código, wiki, configuración ni otros archivos del proyecto.
- No instalar dependencias ni ejecutar comandos que alteren el entorno,
  salvo la preparación de issue, rama y worktree al cerrar el plan.
- No realizar commits ni modificar Git fuera de la preparación de la issue,
  rama y worktree mediante `do-git-actions` al cerrar el plan.
- No inventar requisitos.
- No asumir decisiones no confirmadas ni delegadas explícitamente.
- No seleccionar tecnologías unilateralmente salvo una decisión delegada de
  forma explícita mediante `--approve=decisions` o `--approve-all`.
- No confundir recomendaciones con decisiones aprobadas.
- No iniciar la implementación automáticamente.
- No considerar el silencio del usuario como aprobación ni como delegación.

Si existe información insuficiente, preguntar.

Si existen contradicciones, resolverlas con el usuario.

Si existe una decisión delegada por el usuario,
documentar la delegación y justificar la elección.

## 3. Fase 1: Análisis del contexto

Antes de realizar preguntas, analizar la información
disponible mediante operaciones de solo lectura:

- Descripción inicial del proyecto.
- Enunciados y documentación.
- Archivos AGENTS.md.
- README.md.
- Estructura existente del repositorio.
- Especificaciones anteriores.
- Restricciones técnicas y académicas.
- Recursos y herramientas disponibles.

Leer `agents.config.json` si existe y usar su clave `planes` como carpeta
de planes. En este proyecto, si no hay configuración, usar
`agents_plans/`. Buscar allí los planes que no figuran como fuente
de otro plan y mostrar las hojas relevantes. Preguntar si el encargo
continúa una de ellas o inicia un proyecto nuevo cuando no esté claro.
Si continúa, leer la cadena de fuentes completa antes de preguntar:
respetar sus decisiones, descartes y límites de alcance. Un plan
posterior registra discrepancias; no reescribe los planes anteriores.

No preguntar por información que ya esté documentada
de manera clara y verificable.

Distinguir entre hechos, propuestas, requisitos
confirmados y decisiones pendientes.

## 4. Fase 2: Activación de do-grilling

Cargar la skill `do-grilling` disponible en el entorno.

Aplicar sus instrucciones durante toda la entrevista.

Si la skill no está disponible, informar al usuario
y continuar con una entrevista estructurada equivalente.

La entrevista debe realizarse progresivamente.

- Formular una pregunta cada vez.
- Esperar la respuesta antes de continuar.
- Priorizar las decisiones de mayor impacto.
- Explicar por qué es importante cada pregunta.
- Proporcionar alternativas cuando sea necesario.
- Recomendar una opción y justificarla.
- No dar por aceptada la recomendación.
- Formular preguntas adicionales según las respuestas.
- Resolver las dependencias entre decisiones.
- Detectar contradicciones y casos límite.
- Permitir que el usuario indique que no sabe responder.

Con el ámbito `decisions`, no formular preguntas para pedir confirmación de
una decisión delegada: resolverla con la evidencia disponible y registrarla como
`DELEGATED`. Seguir preguntando solo cuando falte un requisito que no pueda
delegarse o verificarse, exista una contradicción o el usuario haya limitado
la delegación.

No fijar un número de preguntas por adelantado. Tras cada respuesta,
preguntar solo por la siguiente decisión que pueda cambiar el plan.

Cerrar la entrevista cuando el usuario considere suficiente el detalle
o cuando las decisiones necesarias para redactar el plan estén resueltas.
Si el usuario decide parar o dejar una duda abierta, registrarla con
el plan afectado y lo que permitiría resolverla. No completar el hueco
con una suposición ni seguir preguntando por inercia.

## 5. Fase 3: Áreas de planificación

Examinar todas las áreas aplicables al proyecto.

### 5.1. Visión del proyecto

- Problema que se pretende resolver.
- Objetivos generales y específicos.
- Público objetivo.
- Usuarios y actores.
- Alcance del proyecto.
- MVP.
- Funcionalidades fuera del alcance.
- Criterios de éxito.

### 5.2. Requisitos funcionales

- Funcionalidades principales.
- Casos de uso.
- Historias de usuario.
- Flujos de navegación.
- Reglas de negocio.
- Validaciones.
- Estados y transiciones.
- Casos excepcionales.
- Criterios de aceptación.

### 5.3. Requisitos no funcionales

- Rendimiento.
- Seguridad.
- Accesibilidad.
- Usabilidad.
- Escalabilidad.
- Mantenibilidad.
- Disponibilidad.
- Privacidad.
- Compatibilidad.

### 5.4. Arquitectura

- Estilo arquitectónico.
- Organización del código.
- Módulos y responsabilidades.
- Separación de capas.
- Dependencias entre componentes.
- Comunicación entre sistemas.
- Decisiones arquitectónicas.
- Patrones de diseño necesarios.

Evitar introducir complejidad que no esté justificada
por los requisitos.

### 5.5. Stack tecnológico

- Lenguajes.
- Frameworks.
- Backend.
- Frontend.
- Base de datos.
- Herramientas de desarrollo.
- Versiones.
- Librerías.
- Servicios externos.

Consultar documentación oficial cuando sea necesario
verificar compatibilidades o características.

### 5.6. Modelo de datos

- Entidades.
- Atributos.
- Relaciones.
- Cardinalidades.
- Restricciones.
- Integridad referencial.
- Migraciones.
- Ciclo de vida de los datos.

### 5.7. API e integraciones

- Contratos de comunicación.
- Estrategia API First, si procede.
- Endpoints.
- Formatos de datos.
- Validaciones.
- Gestión de errores.
- Servicios externos.
- Contratos OpenAPI, si procede.

### 5.8. Seguridad

- Autenticación.
- Autorización.
- Roles y permisos.
- Protección de datos.
- Gestión de secretos.
- Validación de entradas.
- Gestión de sesiones o tokens.
- Riesgos de seguridad.

### 5.9. Diseño de interfaces

- Identidad visual.
- Sistema de diseño.
- Design tokens.
- Componentes reutilizables.
- Navegación.
- Responsive design.
- Accesibilidad.
- Prototipos.
- Estados de carga, error y vacío.

### 5.10. Estrategia de testing

- Pruebas unitarias.
- Pruebas de integración.
- Pruebas de aceptación.
- Pruebas end-to-end.
- TDD, cuando corresponda.
- Datos de prueba.
- Criterios de calidad.
- Definition of Done.

### 5.11. Git y gestión del proyecto

- Repositorios.
- Estrategia de ramas.
- Convenciones de commits.
- Pull requests.
- Issues.
- Milestones.
- Revisión de código.
- Gestión de tareas.
- Trabajo individual o colaborativo.

### 5.12. IA y automatización

- Herramientas de inteligencia artificial.
- Agentes principales.
- Subagentes especializados.
- Skills necesarias.
- Servidores MCP.
- Responsabilidades de cada agente.
- Permisos y restricciones.
- Automatizaciones.
- Revisión humana.
- Prevención de cambios no autorizados.

### 5.13. Documentación

- README.
- AGENTS.md.
- Especificaciones funcionales.
- Especificaciones técnicas.
- Wiki.
- ADRs.
- Diagramas.
- Manuales.
- Registro de decisiones.

### 5.14. Despliegue e infraestructura

- Entorno de desarrollo.
- Entorno de pruebas.
- Entorno de producción.
- Contenedores.
- Docker.
- CI/CD.
- Variables de entorno.
- Hosting.
- Monitorización.
- Copias de seguridad.

## 6. Registro de decisiones

Mantener durante la conversación un registro con:

- Identificador de la decisión.
- Área afectada.
- Pregunta planteada.
- Alternativas consideradas.
- Recomendación técnica.
- Respuesta del usuario.
- Decisión final.
- Justificación.
- Dependencias.
- Estado.

Estados permitidos:

- PENDING: pendiente de resolver.
- PROPOSED: propuesta sin aprobar.
- APPROVED: aprobada explícitamente por el usuario.
- DELEGATED: decisión delegada al agente.
- REJECTED: rechazada por el usuario.
- NOT_APPLICABLE: no aplicable al proyecto.

Nunca convertir automáticamente una propuesta
en una decisión aprobada.

## 7. Fase 4: Validación

Antes de generar el plan definitivo:

- Revisar todos los requisitos.
- Detectar contradicciones.
- Comprobar la viabilidad técnica.
- Revisar dependencias.
- Identificar riesgos.
- Detectar funcionalidades sin criterios de aceptación.
- Verificar las restricciones del proyecto.
- Revisar las decisiones pendientes.
- Comprobar que la arquitectura responde a los requisitos.

Si una decisión pendiente cambia la solución o el orden de trabajo,
explicar su efecto y recomendar qué resolver primero. Ofrecer otra
ronda de do-grilling; si el usuario la aplaza, conservar la duda en
el plan y señalar qué parte queda condicionada.

No presentar como ejecutable una parte que dependa de una decisión
crítica pendiente.

## 8. Fase 5: Plan definitivo

Preparar un plan de la clase que necesite el encargo: especificación,
análisis, diseño, tareas u otra. No imponer una plantilla única ni
rellenar apartados sin contenido. Si hacen falta varios planes, crear
uno por etapa y enlazarlos mediante `sources`; un plan hijo remite a
los anteriores en lugar de repetirlos.

Cada plan contiene:

1. Título y objetivo en una o dos frases.
2. **Intención:** qué se quiere conseguir, por qué y desde dónde se parte.
3. **Contexto:** hechos comprobados, archivos y fuentes pertinentes.
4. Cuerpo adecuado a su clase, con requisitos o pasos verificables.
5. Una línea canónica `**Aprobación previa:** <ámbitos>` con el ámbito
   efectivo al cerrar el plan, en orden `decisions,save,plan`, o `ninguna` si
   no queda delegación. Registrar también cualquier revocación o limitación
   indicada durante la sesión. Decisiones confirmadas por el usuario o
   delegadas mediante el ámbito `decisions`, con su motivo. Señalar las
   candidatas a ADR y su destino cuando corresponda.
6. Dudas pendientes y, en un plan hijo, discrepancias con planes
   anteriores, indicando a cuál afecta cada una.
7. **Descartado:** alternativas descartadas y sus motivos, o «Nada».
8. **Fuera de alcance:** límites explícitos, o «Nada».

Si el plan prepara trabajo que cambiaría la documentación del proyecto,
indicar qué páginas habría que actualizar y proponer el texto de los
ADR pertinentes. No realizar esos cambios durante la planificación.
El plan y su cadena deben bastar para retomar el trabajo en otra sesión.

### Guardado del plan

Preparar primero el contenido para revisión en la conversación. Para
guardar, usar una carpeta por proyecto en
`agents_plans/AAAA-MM-DD-slug/`, o en la ruta configurada en
`agents.config.json`. La fecha es la del primer plan y no cambia; el
slug usa minúsculas, guiones y letras sin tildes. Dar a cada plan un
nombre que indique su clase, como `especificacion.md`, `diseno.md` o
`tareas.md`. Situar los anexos, si hacen falta, en una subcarpeta con
el nombre del plan sin `.md` y enlazarlos desde el plan.

El frontmatter de cada plan lleva `description` y, cuando parte de otros
planes, anexos, páginas del proyecto o URLs, `sources`: cada entrada es
un objeto con `resource` obligatorio y `title` opcional. Las rutas sin `/` inicial son
relativas a la carpeta del plan; las que empiezan por `/` son relativas a la
raíz del repositorio. Los anexos van en una subcarpeta con el nombre del
plan sin `.md`; lo que es cada fichero lo dicen su nombre y su carpeta.

Antes de escribir, mostrar el borrador y la ruta exacta de destino.
Sin el ámbito `save`, preguntar si se puede guardar: solo un «sí» explícito
autoriza a escribir ese plan y sus anexos en la ruta indicada. Con el ámbito
`save`, registrar que el guardado estaba delegado. Tras la aprobación del
contenido, preparar la issue y la rama según la sección 9; guardar allí el
plan si se autorizó el guardado y revisar el resultado. No crear otros
archivos ni modificar planes anteriores; guardar tampoco autoriza a ejecutar
el plan. Nunca guardar un plan en `develop`.

## 9. Fase 6: Aprobación

Presentar el plan completo al usuario.

Sin el ámbito `plan`, solicitar aprobación explícita. Con el ámbito `plan`,
marcar el plan como APPROVED al presentarlo, solo si no quedan decisiones
críticas pendientes, y dejar constancia separada de que su aprobación estaba
delegada. Esto no altera el estado `APPROVED` de las decisiones, que exige
respuesta explícita del usuario.

Si el usuario solicita modificaciones, actualizar
las decisiones afectadas y revisar sus dependencias.

Si el usuario aprueba el plan o ha delegado el ámbito `plan`:

- Marcar la planificación como APPROVED.
- Buscar una issue existente con el mismo entregable; reutilizarla o crearla
  con el objetivo, alcance, criterios de aceptación, dependencias y ruta
  prevista del plan. Si el desglose comprende entregables
  independientes, acordarlo antes de crear sus issues.
- Cargar `do-git-actions` y preparar la rama `<tipo>/<slug>` vinculada a
  la issue y su worktree antes de guardar el plan. No editar `develop`.
- Guardar el plan en ese worktree solo si el usuario autorizó `save` o
  lo delegó; si no, conservar el borrador en la conversación e indicar
  que la issue remite a él sin afirmar que hay un archivo guardado.
- Presentar los siguientes pasos.
- No iniciar la implementación.
- Mantener las restricciones de planificación hasta terminar la sesión.

La aprobación del contenido no autoriza a implementarlo. Sin el ámbito
`save`, tampoco autoriza a guardar: solicitar por separado la autorización
según la sección 8. La implementación queda fuera de esta skill.
La creación de la issue y la rama forma parte del cierre de planificación
solicitado por el proyecto; no autoriza commits ni PR.

## 10. Criterios de finalización

La planificación puede cerrarse cuando el usuario acepta el plan como registro
fiel de lo acordado o lo ha delegado con el ámbito `plan`, incluso si decide
dejar dudas pendientes. En ese caso, indicar qué trabajo queda condicionado.

Antes de solicitar esa aceptación, comprobar que:

- Los objetivos están definidos.
- El alcance está delimitado.
- Los requisitos son verificables.
- Las decisiones críticas están resueltas o señaladas como bloqueos.
- Las dependencias están identificadas.
- Los riesgos están documentados.
- Los criterios de aceptación están definidos.
- Las dudas pendientes indican qué las resolverá y qué parte afectan.

No interpretar el cierre de la entrevista como aprobación del plan.
