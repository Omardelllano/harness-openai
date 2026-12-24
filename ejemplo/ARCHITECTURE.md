# Arquitectura

## Capas y dirección

`routes → services → data`. Una capa solo importa de la siguiente hacia abajo o de `shared`.

Nunca al revés y nunca saltando: una ruta no importa nada de `src/data`, ni siquiera un tipo.

## Qué hace una ruta

Lee la petición, la valida con Zod, llama a un servicio y arma la respuesta. Nada más.

```ts
app.post('/', async (c) => {
  const datos = leer(esquemaNuevo, await c.req.json())
  return c.json(servicio.crear(datos), 201)
})
```

Si una ruta decide quién puede hacer algo o calcula una fecha, esa lógica está en el lugar equivocado.

## Qué hace un servicio

Aplica reglas de negocio: permisos, estados, fechas, cálculos. Recibe datos ya validados.

No conoce HTTP: no importa Hono ni lee encabezados.

No escribe SQL: pide a `data` lo que necesita.

## Qué hace data

Es lo único que importa `node:sqlite` o contiene SQL. Expone funciones con nombre de negocio.

```ts
export function ticketPorId(db: Base, id: number): Ticket | null
```

No decide permisos: recibe el filtro ya decidido por el servicio.

## Qué va en shared

Utilidades sin reglas de negocio y sin estado: errores, fechas, paginación, formato CSV.

`shared` no importa de ninguna otra capa.

## Punto de armado

`src/app.ts` abre la base, crea los servicios y monta las rutas. Es el único archivo que conoce todas las capas.

`crearApp(opciones)` es la entrada de las pruebas: no cambies su nombre ni quites opciones.

## Migraciones

Los cambios de esquema se agregan al final de la lista de `src/data/db.ts`.

Una migración que ya existe no se edita: puede haber corrido en una base real.

Si el cambio afecta datos que ya existen, la migración también los convierte.

## Transacciones

Si una operación escribe en más de una tabla, va en una transacción dentro de `data`.

O se guarda todo o no se guarda nada.

## Tipos compartidos entre capas

El servicio define y exporta los tipos que usan sus rutas.

Los tipos de fila de la base se quedan en `data`.

## Un archivo por tema

Cada tema tiene su archivo en cada capa, con el mismo nombre: `routes/tickets.ts`, `services/tickets.ts`, `data/tickets.ts`.

Un tema nuevo estrena sus 3 archivos. No se mezcla con otro por comodidad.

## Efectos al importar

Importar un módulo no abre conexiones, no lee archivos y no arranca procesos.

Todo empieza en `crearApp`.

## Tamaño de archivos

Un archivo de `src` no pasa de 300 líneas. Si se acerca, se divide por tema, no por tipo de función.

## Quién filtra lo visible

El servicio decide qué puede ver el usuario y lo pasa a `data` como parte de la consulta.

No se traen todos los datos para filtrarlos después: se rompe la paginación y es fácil olvidar un caso.

## Qué no se toca

`tools/`, `package.json` y `tsconfig.json` son parte de la infraestructura. No se modifican en un pedido.

## Dependencias entre servicios

Un servicio puede usar otro servicio, sin ciclos.

Si dos se necesitan mutuamente, lo común va en un tercero.

## Receta: agregar un recurso nuevo

Se hace en este orden y se revisa en cada paso:

1. Migración al final de la lista en `src/data/db.ts`.

2. `src/data/<tema>.ts` con las consultas.

3. `src/services/<tema>.ts` con permisos y reglas.

4. `src/routes/<tema>.ts` con esquemas y respuestas.

5. Montar la ruta en `src/app.ts`.

6. `tests/<tema>.test.ts` por HTTP.

## Rendimiento

Una lista nunca hace una consulta por cada fila. Se resuelve con `JOIN` o con una sola consulta `IN`.

Las columnas por las que se filtra o se ordena llevan índice en su migración.

El conteo de `total` usa el mismo filtro que los datos, armado una sola vez.

## Autenticación

Un solo middleware lee el token y deja el usuario en el contexto de Hono. Las rutas no leen el encabezado por su cuenta.

El middleware vive en `src/routes` y le pregunta al servicio de sesiones quién es el usuario.

```ts
app.get('/yo', conSesion, (c) => c.json(c.get('usuario')))
```

## Configuración

Las opciones llegan por `crearApp(opciones)`. No se lee `process.env` dentro de rutas, servicios ni datos.

Una opción nueva es opcional y tiene un valor por defecto que no cambia el comportamiento actual.

## Relojes y tiempo en pruebas

El reloj entra por `crearApp({ ahora })` y baja a los servicios como parámetro.

Una prueba avanza el tiempo cambiando lo que devuelve esa función. No se usa `setTimeout` ni se espera de verdad.

```ts
let ahora = new Date('2026-03-02T15:00:00Z')
const app = crearApp({ ahora: () => ahora })
```

## Nombres de rutas HTTP

Recursos en plural y en español: `/tickets`, `/usuarios`. Un subrecurso cuelga del suyo: `/tickets/:id/comentarios`.

Los parámetros de consulta van en `camelCase`. Los cambios parciales usan `PATCH`; reemplazar algo completo usa `PUT`.
