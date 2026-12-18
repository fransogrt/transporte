---
description: Autenticación y autorización de clientes, trabajadores y aplicaciones integradas, y el perfil de desarrollo local.
---

# Seguridad

Los clientes acceden con CIF y los trabajadores con correo electrónico; ambos usan autenticación de usuario. Las aplicaciones externas usan una clave API en una cabecera específica. Las contraseñas se almacenan protegidas y las claves API no se registran en texto plano.

La autorización no se limita al rol: un cliente solo puede consultar o modificar recursos de su empresa. El seguimiento público utiliza una representación distinta que excluye datos de identidad, dirección y mercancía.

La regeneración de una clave API invalida la anterior. El cambio de contraseña exige verificar la contraseña actual y los trabajadores no modifican los datos de otros trabajadores.

## Enfoque y conceptos

Según ADR-02 de [Decisiones del backend](ADR.md), el enfoque elegido es Spring Security. La dependencia `spring-boot-starter-security` está declarada en `back/pom.xml`. En todos los perfiles menos en `dev`, la configuración permanece con los valores predeterminados: toda ruta exige autenticación con HTTP básico o formulario y las escrituras llevan token CSRF. No se adopta el contexto basado en `ThreadLocal` del ejemplo docente.

El perfil de desarrollo `dev` es la única configuración propia, en `back/src/main/java/es/transporteslevante/infrastructure/security/DevCatalogSecurityConfig.java` (ADR-11 de [Decisiones del backend](ADR.md)). Se activa de forma explícita con `--spring.profiles.active=dev` y existe mientras no haya autenticación de trabajadores, para conectar la SPA con el catálogo en local:

- Deja anónimas solo las rutas del catálogo territorial: `/api/communities`, `/api/provinces`, `/api/municipalities`, con sus subrutas, y `/api/logistic-zones`. Cualquier otra ruta sigue exigiendo autenticación (401 sin credenciales).
- Mantiene la protección CSRF. El token se publica en la cookie `XSRF-TOKEN`, legible por la SPA, y se devuelve en la cabecera `X-CSRF-TOKEN` del contrato. Una escritura sin un token válido se rechaza con 403, el estado que dicta el contrato; para que así sea, el reenvío interno a la página de error no exige autenticación.
- Hace que el servidor escuche solo en `127.0.0.1`, según `back/src/main/resources/application-dev.properties`.

El cliente Angular copia la cookie a la cabecera al escribir ([datos y estado del frontend](../frontend/datos-y-estado.md)) y `npm start` reenvía `/api` al backend local.

Autenticación identifica a quien hace la petición; autorización decide si puede realizar la operación sobre ese recurso concreto. Tener identidad válida o un rol no sustituye la comprobación de pertenencia del recurso a la empresa.

La identidad pertenece a la petición, no a un campo estático mutable compartido. En un servidor con reutilización de hilos, un `ThreadLocal` pertenece al hilo y puede sobrevivir a una petición si no se limpia. El contexto y su propagación deben gestionarse mediante los mecanismos de seguridad elegidos, considerando también ejecución asíncrona.

Los apuntes de tokens opacos aportan conceptos de caducidad, revocación, almacenamiento de hashes y rotación atómica de refresh tokens. Son conocimiento de referencia, no una selección del mecanismo de autenticación del proyecto. Ningún token, contraseña o clave API debe incorporarse a logs o mensajes de error.

**Referencias de conocimiento:** notas locales `Java - Login con Tokens`, `Java - Hilos en Tomcat` y `Java - Spring Boot`, en `1 - Apuntes/Java/` de la bóveda.

**Fuente:** [Especificación unificada](../fuentes/transportes-levante-v2.pdf), apartado 18.
