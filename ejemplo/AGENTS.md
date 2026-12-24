# Mesa de ayuda
API de tickets de soporte. Node 24, TypeScript, Hono, Zod, SQLite (`node:sqlite`) y Vitest.

## Comandos
- `npm run check`: todo lo que revisa CI. Déjalo en verde antes de terminar.
- `npm test`: solo las pruebas. Acepta un archivo: `npm test tests/salud.test.ts`.
- `npm run typecheck`: solo los tipos.

## Reglas de oro
1. Capas: `routes → services → data`. `shared` lo usan todas.
2. Una regla de negocio se calcula en un solo lugar.
3. Si el pedido cambia una regla, actualiza su documento en el mismo cambio.
4. Busca antes de escribir: quizá ya existe.

## Dónde está cada cosa
Este archivo es un mapa. Abre solo lo que necesites para el pedido.

| Si vas a… | Lee |
|---|---|
| crear archivos, mover código o tocar la base | `ARCHITECTURE.md` |
| escribir código o pruebas | `docs/CONVENTIONS.md` |
| tocar permisos, estados, límites o cálculos | `docs/PRODUCT.md` |
| planear, corregir un error o entregar | `docs/PLANS.md` |

## Mantener el mapa
- Este archivo no pasa de 100 líneas. El detalle va en su documento.
- Un documento nuevo se agrega a la tabla de arriba.
