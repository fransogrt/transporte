---
description: Colores de referencia de las variantes Ruta clásica y Logística premium y tonos derivados para el sistema de diseño.
---

# Paleta de color

La identidad visual tiene dos variantes, **Ruta clásica** y **Logística premium**. Cada una combina azul oscuro, verde, gris azulado y gris claro. Ambas comparten el ámbar cálido como color alternativo de acento (ADR-06 de [Decisiones de frontend](ADR.md)). Los valores hexadecimales de la columna «Base» proceden de la paleta visual aportada para el proyecto y son la referencia; HSL expresa esos mismos colores con cifras redondeadas a una décima.

| Variante | Color | Base HEX | HSL aproximado |
| --- | --- | --- | --- |
| Ruta clásica | Azul oscuro | `#10243A` | `hsl(211.4 56.8% 14.5%)` |
| Ruta clásica | Verde bosque | `#176B4D` | `hsl(158.6 64.6% 25.5%)` |
| Ruta clásica | Gris azulado | `#B7C7D1` | `hsl(203.1 22.0% 76.9%)` |
| Ruta clásica | Gris claro | `#F1F4F6` | `hsl(204.0 21.7% 95.5%)` |
| Logística premium | Azul oscuro | `#111E34` | `hsl(217.7 50.7% 13.5%)` |
| Logística premium | Verde esmeralda | `#008A70` | `hsl(168.7 100.0% 27.1%)` |
| Logística premium | Gris azulado | `#88A1AF` | `hsl(201.5 19.6% 61.0%)` |
| Logística premium | Gris claro | `#EAF0F2` | `hsl(195.0 23.5% 93.3%)` |
| Ambas | Ámbar cálido, acento alternativo | `#E6A33A` | `hsl(36.6 77.5% 56.5%)` |

## Tonos derivados

La siguiente escala ofrece candidatos para los futuros tokens. Cada base ocupa el nivel 500; los niveles 100 y 300 son mezclas sRGB con blanco al 80 % y 40 %, y los niveles 700 y 900 son mezclas con negro al 20 % y 40 %. Estos tonos son derivados matemáticos, no colores adicionales de la referencia visual. Antes de asignarles funciones como texto, superficie, borde o estado, hay que comprobar el contraste de cada combinación.

| Variante | Color | 100 | 300 | 500 | 700 | 900 |
| --- | --- | --- | --- | --- | --- | --- |
| Ruta clásica | Azul oscuro | `#CFD3D8` | `#707C89` | `#10243A` | `#0D1D2E` | `#0A1623` |
| Ruta clásica | Verde bosque | `#D1E1DB` | `#74A694` | `#176B4D` | `#12563E` | `#0E402E` |
| Ruta clásica | Gris azulado | `#F1F4F6` | `#D4DDE3` | `#B7C7D1` | `#929FA7` | `#6E777D` |
| Ruta clásica | Gris claro | `#FCFDFD` | `#F7F8FA` | `#F1F4F6` | `#C1C3C5` | `#919294` |
| Logística premium | Azul oscuro | `#CFD2D6` | `#707885` | `#111E34` | `#0E182A` | `#0A121F` |
| Logística premium | Verde esmeralda | `#CCE8E2` | `#66B9A9` | `#008A70` | `#006E5A` | `#005343` |
| Logística premium | Gris azulado | `#E7ECEF` | `#B8C7CF` | `#88A1AF` | `#6D818C` | `#526169` |
| Logística premium | Gris claro | `#FBFCFC` | `#F2F6F7` | `#EAF0F2` | `#BBC0C2` | `#8C9091` |
| Ambas | Ámbar cálido | `#FAEDD8` | `#F0C889` | `#E6A33A` | `#B8822E` | `#8A6223` |

La referencia de color todavía no está aplicada a los tokens: `web/src/styles/s01_utilities/_variables.scss`, `web/src/styles/s03_base/_system-tokens.scss` y `web/src/styles/s02_vendor/material/_sistema.scss` conservan la configuración visual anterior. La escala de esta página no describe los colores que muestra hoy la aplicación ejecutable.
