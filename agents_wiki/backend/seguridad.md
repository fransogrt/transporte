---
description: Autenticación y autorización de clientes, trabajadores y aplicaciones integradas.
---

# Seguridad

Los clientes acceden con CIF y los trabajadores con correo electrónico; ambos usan autenticación de usuario. Las aplicaciones externas usan una clave API en una cabecera específica. Las contraseñas se almacenan protegidas y las claves API no se registran en texto plano.

La autorización no se limita al rol: un cliente solo puede consultar o modificar recursos de su empresa. El seguimiento público utiliza una representación distinta que excluye datos de identidad, dirección y mercancía.

La regeneración de una clave API invalida la anterior. El cambio de contraseña exige verificar la contraseña actual y los trabajadores no modifican los datos de otros trabajadores.

## Enfoque y conceptos

Según ADR-02 de [Decisiones del backend](ADR.md), el enfoque elegido es Spring Security. La dependencia `spring-boot-starter-security` está declarada en `backend/pom.xml` y su configuración permanece con los valores predeterminados: no hay configuración propia todavía y no se adopta el contexto basado en `ThreadLocal` del ejemplo docente.

Autenticación identifica a quien hace la petición; autorización decide si puede realizar la operación sobre ese recurso concreto. Tener identidad válida o un rol no sustituye la comprobación de pertenencia del recurso a la empresa.

La identidad pertenece a la petición, no a un campo estático mutable compartido. En un servidor con reutilización de hilos, un `ThreadLocal` pertenece al hilo y puede sobrevivir a una petición si no se limpia. El contexto y su propagación deben gestionarse mediante los mecanismos de seguridad elegidos, considerando también ejecución asíncrona.

Los apuntes de tokens opacos aportan conceptos de caducidad, revocación, almacenamiento de hashes y rotación atómica de refresh tokens. Son conocimiento de referencia, no una selección del mecanismo de autenticación del proyecto. Ningún token, contraseña o clave API debe incorporarse a logs o mensajes de error.

**Referencias de conocimiento:** notas locales `Java - Login con Tokens`, `Java - Hilos en Tomcat` y `Java - Spring Boot`, en `1 - Apuntes/Java/` de la bóveda.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 18.
