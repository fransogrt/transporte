---
description: Tecnologías previstas y topología de despliegue reproducible de la aplicación.
---

# Despliegue

La especificación plantea Angular servido por Nginx como punto de entrada, Spring Boot como API y MariaDB en la red interna de Docker. RabbitMQ participa cuando exista integración empresarial. Las migraciones de base de datos se aplican con Flyway.

El despliegue debe ser reproducible con Docker Compose y separar la configuración sensible del repositorio. Las comprobaciones de construcción, pruebas y salud forman parte de la entrega.

Spring Boot, MariaDB, Flyway, Angular, Angular Material, OpenAPI, Docker Compose y Nginx se identifican como tecnologías obligatorias o de referencia docente. El resto del stack propuesto debe contrastarse con el repositorio y la documentación oficial antes de adoptarse.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 20.
