---
description: Decisiones sobre la fuente del contrato HTTP y el enfoque de seguridad del backend.
---

# Decisiones del backend

## ADR-01 · El archivo OpenAPI es la fuente de verdad del contrato HTTP

**Contexto:** Angular y el backend necesitan acordar operaciones, entradas, respuestas y errores antes de implementar. Los apuntes de API First permiten definir el contrato en una interfaz Java anotada o en un documento independiente.
**Decisión:** Diseñar y revisar el contrato HTTP en un archivo OpenAPI YAML antes de implementar. El backend debe ajustarse a ese documento; Swagger UI sirve para mostrarlo y explorarlo. La decisión fue confirmada por el usuario el 10 de diciembre de 2026.
**Alternativas descartadas:** Mantener una interfaz Java anotada como fuente principal del contrato, o editar manualmente dos contratos paralelos: se prioriza una especificación independiente del lenguaje y se evita su divergencia.
**Consecuencias:** Los cambios de interfaz requieren revisar la especificación y comprobar la conformidad de la implementación. La ubicación del archivo, su versión OpenAPI y las herramientas de validación o generación no están decididas. Esta decisión no acredita que exista ya una API implementada.

## ADR-02 · Usar Spring Security como enfoque de seguridad

**Contexto:** Los apuntes incluyen un ejemplo docente de autenticación con tokens opacos y un contexto propio basado en `ThreadLocal`. Incorporarlo literalmente introduciría una infraestructura de seguridad propia.
**Decisión:** Mantener Spring Security como enfoque del backend, según lo confirmado por el usuario. Aprovechar los conceptos de autenticación, autorización y aislamiento de identidad sin adoptar el contexto artesanal del ejemplo.
**Alternativas descartadas:** Convertir el filtro y el `SecurityContext` propios de los apuntes en la implementación del proyecto.
**Consecuencias:** El formato de token, su transporte, la renovación y la revocación requieren decisiones específicas posteriores. No se dan por implementados ni se elige JWT frente a tokens opacos por esta decisión.

## Fuentes

- Acuerdos explícitos del usuario durante la incorporación de conocimientos de la bóveda.
- [API First — cesguiro.es](https://cesguiro.es/doku.php/clase/daw/dws/api_first).
- Notas de origen: `Java/Java - API First.md` y `Java/Java - Login con Tokens.md`, en `1 - Apuntes/` de la bóveda local.
