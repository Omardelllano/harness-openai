# Convenciones

## Idioma y nombres

Nombres, comentarios y mensajes en español. Funciones y variables en `camelCase`, tipos en `PascalCase`, archivos en `kebab-case`.

Un nombre dice qué devuelve o qué hace: `ticketsVencidos`, no `procesar` ni `datos2`.

## Errores esperados

Se lanzan con `ErrorApp(estado, codigo, mensaje)`. Las rutas no arman respuestas de error a mano.

```ts
throw new ErrorApp(409, 'correo_repetido', 'Ese correo ya tiene cuenta')
```

El código va en `snake_case` y no cambia aunque cambie el mensaje.

## Validar en la frontera

Todo lo que entra por HTTP pasa por un esquema de Zod antes de llegar al servicio: cuerpo, parámetros y consulta.

Después de validar se confía en el tipo. No se vuelve a revisar lo mismo más adentro.

Una entrada inválida responde 400 con código `datos_invalidos`.

## Funciones cortas

Una función hace una cosa y cabe en una pantalla, unas 40 líneas.

Si necesita más de 3 niveles de sangría, saca una parte con nombre propio.

## No repetir

Antes de escribir una función de apoyo, busca en `src/shared` y en el servicio del tema.

La segunda vez que necesitas la misma lógica, la compartes. No la copias y la cambias un poco.

## Fechas

Se guardan y se responden en ISO 8601 con zona UTC: `2026-03-02T15:00:00.000Z`.

La hora actual sale del reloj de `crearApp({ ahora })`. Nunca `new Date()` ni `Date.now()` dentro de un servicio.

## TypeScript

Modo estricto. Sin `any`, sin `as unknown as` y sin `@ts-ignore`.

Si el tipo de una fila de SQLite no se conoce, se convierte en un solo lugar de `data`.

Los imports relativos llevan la extensión `.ts`.

## Comentarios

Explican por qué, no qué. Si hace falta explicar qué hace una línea, cambia el nombre.

Nada de código comentado: para eso está el historial de git.

## Respuestas

JSON con claves en `camelCase`. Un campo sin valor va como `null`, no se omite.

Crear responde 201 con el recurso. Borrar o cerrar sin contenido responde 204.

## Constantes

Un número con significado lleva nombre y vive junto a la regla que lo usa.

```ts
const HORAS_SESION = 8
```

El mismo valor no se escribe en dos archivos.

## Pruebas

Una por comportamiento, con nombre que se lee como frase: `'un cliente no ve tickets de otro'`.

Se prueba por HTTP con `crearApp().request(…)`, no llamando funciones internas.

Cada prueba crea su propia app y sus datos. Ninguna depende del orden.

## Consultas SQL

Siempre con parámetros `?`. Nunca se arma SQL pegando texto que vino del usuario.

```ts
db.prepare('SELECT * FROM tickets WHERE cliente_id = ?').all(clienteId)
```

Las columnas se llaman en `snake_case`.

## Código sin uso

Lo que ya no se usa se borra: funciones, tipos, columnas de respuesta y archivos.

No se deja «por si acaso».

## Manejo de nulos

`null` significa «no hay valor». `undefined` solo aparece en parámetros opcionales.

No se usa `!` para callar al compilador: se revisa el caso.

## Orden dentro de un archivo

Primero tipos y constantes, luego lo que se exporta, al final los apoyos privados.

## Seguridad de entradas

Todo texto libre tiene un largo máximo en su esquema. Los correos se guardan en minúsculas y sin espacios alrededor.

Un identificador en la URL se convierte a entero positivo. Si no se puede, 400.

Nunca se devuelve al usuario el texto de un error interno ni de SQLite.

## Textos para el usuario

Mensajes cortos, en tuteo y sin tecnicismos. Dicen qué pasó y, si se puede, qué hacer.

```ts
'Ese correo ya tiene cuenta. Inicia sesión.'
```

Sin signos de exclamación y sin culpar al usuario.

## Imports

Primero los de Node, luego los paquetes, al final los propios. Una línea en blanco entre grupos.

Los tipos se importan con `type`. No se usan archivos `index.ts` que solo reexportan.

## Enteros, porcentajes y redondeo

Los conteos son enteros. Los porcentajes se calculan al final y se redondean una sola vez.

Dividir entre cero no es un error: el resultado es `null`.

## Ejemplo de prueba completa

```ts
test('un cliente no ve tickets de otro', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  const leo = await entrar(app, 'leo@demo.test')
  const { id } = await crearTicket(app, ana)
  const r = await app.request(`/tickets/${id}`, { headers: leo })
  expect(r.status).toBe(404)
})
```

Los apoyos como `entrar` y `crearTicket` viven en `tests/apoyo.ts` y se comparten.

## Promesas y errores

Toda promesa se espera con `await`. No hay promesas sueltas.

No se atrapa un error para ignorarlo. Si se atrapa, se convierte en un `ErrorApp` o se vuelve a lanzar.

## Exportaciones a CSV

Se arman con una sola función de `src/shared`, que escapa comas, comillas y saltos de línea.

Primera fila con encabezados, codificación UTF-8 y `Content-Type: text/csv; charset=utf-8`.
