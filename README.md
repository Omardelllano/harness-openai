# Harness mínimo para agentes de código

**Plantilla no oficial, sin relación con OpenAI.** Es una versión mínima de ideas de su artículo [Harness engineering](https://openai.com/index/harness-engineering/), probada en una API real de 10 sprints.

Un *harness* es lo que rodea al agente: instrucciones, documentos y revisiones automáticas. Este sirve con cualquier agente que lea `AGENTS.md`; `CLAUDE.md` lo importa para Claude Code. Funciona en Windows, macOS y Linux con Node 22 o superior y Git, sin instalar paquetes.

## Úsalo en tu proyecto

1. Copia a tu repo `AGENTS.md`, `CLAUDE.md`, `ARCHITECTURE.md`, `docs/`, `tools/` y `harness.json`. Si ya tienes alguno, no lo pises: combínalo.
2. Llena lo que está entre `[corchetes]` y borra las reglas que no apliquen.
3. En `harness.json` pon tus capas y dónde viven tus migraciones.
4. Corre la revisión:

```
node tools/check.mjs
```

En CI, compara las migraciones contra tu rama principal. El checkout necesita el historial completo:

```yaml
- uses: actions/checkout@v4
  with: { fetch-depth: 0 }
- run: node tools/check.mjs
  env: { BASE: origin/main }
```

## Qué copiar y qué no

| Pieza | ¿Mañana? | Por qué |
|---|---|---|
| Mapa corto + `docs/` | Sí | 158 de 158 pruebas en las dos variantes que lo usaron, y evitó romper el caché al actualizar reglas (−55 % tokens sin caché vs monolito) |
| Linter que explica cómo arreglar | Sí, si tu proyecto tiene capas | En el ensayo atrapó 3 cruces. En la prueba final, ninguno: es un cinturón de seguridad |
| Candado de migraciones | Sí, si tienes base de datos | El agente de limpieza editó una migración vieja con la regla escrita en ese mismo archivo |
| Limpieza automática en cada sprint | **Todavía no** | Costó más que crear, y sin ella el código no se degradó |

`prompts/basurero.md` está para correrlo a mano cuando midas un problema. Por ejemplo, `npx jscpd src` busca código repetido y `npx knip` busca código sin uso. Revisa el diff antes de aceptarlo.

## Qué viene de OpenAI y qué es nuestro

| De su artículo | Nuestro |
|---|---|
| Un `AGENTS.md` corto, de unas 100 líneas, como índice | El tope exacto de 100 y el linter que lo revisa |
| `ARCHITECTURE.md` en la raíz y planes en `docs/` | `docs/CONVENTIONS.md` y el contenido de todos los documentos |
| Linters propios cuyos errores explican el arreglo | Las capas `routes → services → data` |
| Agentes que limpian de forma periódica | El prompt de limpieza y el candado de migraciones |

## Resultados

2 vueltas de 10 sprints por variante, con OpenCode y `deepseek-flash`. El detalle está en [`resultados/`](resultados/README.md).

| Variante | Pruebas ocultas | Costo |
|---|---|---|
| A · un `AGENTS.md` de 512 líneas | 156 de 158 | $0.656 |
| B · mapa + linter + limpieza | 158 de 158 | $1.204, de los que $0.707 fueron limpieza |
| C · mapa + linter | 158 de 158 | $0.490 |

**Es una muestra chica:** un proyecto de unas 2,300 líneas, un modelo y 2 vueltas. No demuestra que el mapa sea mejor siempre, ni que la limpieza no sirva en un repo grande.

## Límites de las herramientas

- `capas.mjs` revisa imports relativos de JavaScript y TypeScript. No resuelve alias como `@/data`.
- `migraciones.mjs` vigila archivos, no comportamiento. Si una migración llama una función de tu aplicación y esa función cambia, no se da cuenta.
- Es mejor una carpeta con un archivo por migración. Con un solo archivo también funciona, pero cualquier línea borrada cuenta como error, aunque no sea de una migración.

## El ejemplo

`ejemplo/` es el código final de la variante C, escrito completo por el agente. Necesita Node 24.

```
cd ejemplo
npm install
npm run check
```

Es material de estudio, no un producto listo para producción.

## Licencia

MIT
