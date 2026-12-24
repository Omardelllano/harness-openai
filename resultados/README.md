# Resultados

Prueba del 24 de diciembre de 2026. Una API de tickets de soporte con usuarios, permisos por empresa, historial y SQLite.

## Cómo se midió
- 10 sprints por vuelta, 2 vueltas y 3 variantes: 60 sprints y 18 limpiezas.
- Cada sprint empieza en una sesión nueva. Ninguna persona escribió código de la API.
- OpenCode 1.17.13 con `deepseek-flash`, en horario valle: $0.003 por millón de tokens en caché, $0.15 sin caché y $0.60 de salida.
- Pruebas de aceptación por HTTP que el agente nunca vio: 79 por vuelta.

## Factura
| | A · 512 líneas | B · mapa, linter y limpieza | C · mapa y linter |
|---|---|---|---|
| Costo | $0.656 | $1.204 | $0.490 |
| Solo limpieza | – | $0.707 | – |
| Tokens de entrada sin caché | 1.83 M | 1.87 M | 0.82 M |
| Tiempo de API | 32 min | 80 min | 30 min |

## Calidad al terminar
| | A | B | C |
|---|---|---|---|
| Pruebas ocultas | 156 de 158 | 158 de 158 | 158 de 158 |
| Líneas repetidas, por vuelta | 1.6 % y 0.9 % | 0.4 % y 0.5 % | 1.0 % y 1.5 % |
| Cruces de capa | 0 | 0 | 0 |

## Lo que encontramos
- **Las 2 fallas de A ocurrieron en una sola vuelta**, con sus propias revisiones en verde. Un reporte respondía 500 si la fecha era `ayer`, y un cambio de horario movía vencimientos sin dejar historial.
- **Por qué A gastó más tokens.** Sus reglas vivían en `AGENTS.md`, que viaja al inicio de cada llamada. Al editarlo, la siguiente llamada perdía el caché: 1.1 M de sus 1.83 M tokens sin caché son de esas llamadas.
- **El mapa no hizo que el agente leyera menos.** En los 40 sprints de B y C abrió los 4 documentos.
- **La limpieza editó una migración vieja en 2 ocasiones**, con la regla que lo prohíbe escrita en el mismo archivo. Las bases viejas que probamos abrieron bien, pero en producción es un riesgo innecesario.

## Lo que no podemos afirmar
2 vueltas no alcanzan para decir que una variante falla menos que otra. Tampoco contamos el trabajo de escribir la plantilla.
