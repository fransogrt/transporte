---
name: do-plan
description: >
  Usar cuando el usuario pida planificar un proyecto o cambio de software
  antes de implementarlo. Analiza requisitos, entrevista con do-grilling,
  valida decisiones y prepara un plan revisable.
---

# DO-PLAN

## 1. Objetivo

Definir de manera colaborativa, exhaustiva y verificable
el proyecto antes de comenzar su implementación.

El usuario es el responsable de aprobar las decisiones.
El agente actúa como analista funcional, arquitecto de
software y asesor técnico.

La planificación debe seguir la metodología
Spec-Driven Development (SDD).

## 2. Restricciones obligatorias

Actuar como en un modo de planificación aunque el cliente no ofrezca
un modo Plan. Esta regla limita las acciones del agente durante `do-plan`;
no intenta cambiar el modo de la sesión.

- Usar herramientas solo para leer e investigar el proyecto y las fuentes.
- Pensar, preguntar, contrastar opciones y redactar el plan.
- Escribir únicamente el plan y sus anexos en `agents_plans/`,
  tras la autorización explícita indicada en la sección 8.
- No implementar código ni ejecutar tareas del plan.
- No modificar código, wiki, configuración ni otros archivos del proyecto.
- No instalar dependencias ni ejecutar comandos que alteren el entorno.
- No crear ramas, realizar commits ni modificar Git.
- No inventar requisitos.
- No asumir decisiones no confirmadas.
- No seleccionar tecnologías unilateralmente.
- No confundir recomendaciones con decisiones aprobadas.
- No iniciar la implementación automáticamente.
- No considerar el silencio del usuario como aprobación.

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
- APPROVED: aprobada por el usuario.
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

Generar una propuesta de planificación que incluya:

1. Resumen ejecutivo.
2. Contexto y objetivos.
3. Alcance y MVP.
4. Actores y usuarios.
5. Requisitos funcionales.
6. Requisitos no funcionales.
7. Reglas de negocio.
8. Arquitectura.
9. Stack tecnológico.
10. Modelo de datos.
11. Contratos e integraciones.
12. Seguridad.
13. Diseño de interfaces.
14. Estrategia de testing.
15. Gestión del repositorio.
16. Estrategia de agentes y skills.
17. Documentación.
18. Infraestructura y despliegue.
19. Fases de desarrollo.
20. Dependencias.
21. Riesgos.
22. Criterios de aceptación.
23. Registro de decisiones.
24. Cuestiones pendientes.

Adaptar el contenido al tamaño y naturaleza del proyecto.

No inventar información para rellenar apartados.

## 9. Fase 6: Aprobación

Presentar el plan completo al usuario.

Solicitar aprobación explícita.

Si el usuario solicita modificaciones, actualizar
las decisiones afectadas y revisar sus dependencias.

Si el usuario aprueba el plan:

- Marcar la planificación como APPROVED.
- Presentar los siguientes pasos.
- No iniciar la implementación.
- Mantener las restricciones de planificación hasta terminar la sesión.

La aprobación del contenido no autoriza a guardarlo ni a implementarlo.
Solicitar por separado la autorización para guardar el plan, según
la sección 8. La implementación queda fuera de esta skill.

## 10. Criterios de finalización

La planificación puede cerrarse cuando el usuario acepta el plan
como registro fiel de lo acordado, incluso si decide dejar dudas
pendientes. En ese caso, indicar qué trabajo queda condicionado.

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
