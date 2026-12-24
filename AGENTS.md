# [Nombre del proyecto]
[Qué hace, en una línea. Lenguaje, framework y base de datos.]

## Comandos
- `npm run check`: déjalo en verde antes de terminar.
- [Cómo se corren las pruebas.]

## Reglas de oro
1. Capas: `routes → services → data`. `shared` lo usan todas.
2. Una regla de negocio se calcula en un solo lugar.
3. Si el pedido cambia una regla, actualiza su documento en el mismo cambio.
4. Busca antes de escribir: quizá ya existe.
5. Una migración que ya existe no se edita. Se agrega otra.

## Dónde está cada cosa
Este archivo es un mapa. Abre solo lo que necesites para el pedido.

| Si vas a… | Lee |
|---|---|
| crear archivos, mover código o tocar la base | `ARCHITECTURE.md` |
| escribir código o pruebas | `docs/CONVENTIONS.md` |
| tocar permisos, estados, límites o cálculos | `docs/PRODUCT.md` |
| planear, corregir un error o entregar | `docs/PLANS.md` |

## Mantener el mapa
- No pasa de 100 líneas. El detalle va en su documento.
- Un documento nuevo se agrega a la tabla de arriba.
