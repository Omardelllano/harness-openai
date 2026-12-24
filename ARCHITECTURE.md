# Arquitectura

## Capas
`routes → services → data`. Una capa solo importa de sí misma, de la siguiente o de `shared`. Nunca al revés ni saltando.

| Capa | Hace | No hace |
|---|---|---|
| `routes` | Lee la petición, valida y responde | Decidir permisos ni calcular fechas |
| `services` | Reglas de negocio: permisos, estados, cálculos | Conocer HTTP ni escribir SQL |
| `data` | Es lo único que toca la base | Decidir quién puede ver qué |
| `shared` | Utilidades sin reglas de negocio | Importar de otras capas |

El archivo suelto que arma la aplicación (`src/app.ts`) es el único que conoce todas las capas.
Si cambias las capas, cambia también `harness.json`: es lo que revisa el linter.

## Migraciones
Viven en `migrations/`, un archivo por migración.
Una que ya existe no se edita ni se borra: puede haber corrido en una base real.
Una migración no llama funciones de la aplicación: si esa función cambia mañana, la migración vieja cambiaría con ella. Copia adentro el valor que necesites.

## Transacciones
Si una operación escribe en más de una tabla, va en una transacción. O se guarda todo o nada.
