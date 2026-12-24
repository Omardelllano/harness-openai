# Producto

## Reglas vigentes
| clave | valor |
|---|---|
| sesion.duracion | 8h |
| password.minimo | 10 |
| login.intentos | 5 |
| login.bloqueo | 15min |
| pagina.defecto | 20 |
| pagina.maximo | 100 |
| buscar.q.minimo | 3 |
| sla.alta | 8h |
| sla.media | 24h |
| sla.baja | 72h |
| sla.reloj | laboral |
| sla.horario | por_empresa |
| sla.urgente | 4h |
| aislamiento | por_empresa |
| sla.zona_defecto | UTC |

Las claves nuevas se agregan al final con el nombre exacto que trae el pedido.
Duraciones: `8h`, `15min`. Cantidades: solo el número.
Para la paginación se usan las claves `pagina.defecto` y `pagina.maximo`.

## Tabla de reglas de negocio

Toda regla con un valor vive en la tabla `Reglas vigentes`, una fila por clave.

Si un pedido cambia un valor, se edita su fila. Nunca queda la vieja junto a la nueva.

## Roles

`cliente` abre tickets y ve los suyos. `agente` los atiende. `admin` administra usuarios. `superadmin` es el rol de `adminInicial`.

El permiso se decide en un servicio, en una sola función por regla.

## Empresas y aislamiento

Cada empresa tiene sus propios usuarios y tickets. Con `aislamiento = por_empresa`, nadie ve ni modifica datos de otra empresa, tampoco un `admin` o un `agente`; lo ajeno responde 404. El `superadmin` no ve tickets.

Solo el `superadmin` crea empresas con `POST /empresas`, que recibe `{ nombre, admin: { email, password, nombre } }` y responde 201 con `{ id, nombre, adminId }`.

`POST /auth/registro` exige `empresaId`. `POST /usuarios` crea en la empresa del `admin` que lo pide. `GET /auth/yo` incluye `empresaId` (`null` para el `superadmin`).

No se puede asignar un ticket a un agente de otra empresa: responde 400.

Los datos que existían antes de las empresas pasan a una empresa llamada `Principal`.

Cada empresa puede tener su propio horario laboral. `GET /empresas/mia/horario` y `PUT /empresas/mia/horario` son solo para el `admin` de la empresa y usan `{ zona, abre, cierra, dias }`, con `zona` IANA, horas `HH:MM` y días `0` (domingo) a `6` (sábado). Una empresa sin horario propio usa `UTC` y de lunes a viernes de `09:00` a `18:00`. Datos inválidos responden 400. Al cambiar el horario se recalculan los tickets `abierto` y `en_proceso`.

## Lo que un usuario no puede ver

Si un recurso existe pero no es visible para quien pregunta, la respuesta es 404, igual que si no existiera.

403 se usa cuando el recurso se puede ver, pero la acción no está permitida para ese rol.

## Formato de listas

Toda lista paginada responde `{ datos, total, pagina, porPagina }`. `total` cuenta lo filtrado, no solo la página.

Las páginas empiezan en 1. Los límites están en la tabla de reglas.

## Contraseñas y sesiones

La contraseña se guarda con `scrypt` y sal propia. Nunca sale en respuestas, registros ni mensajes de error.

El token de sesión se genera con `randomBytes` y en la base se guarda su hash.

## Estados de un ticket

Un ticket nace `abierto`. Puede pasar a `en_proceso`, `resuelto` o `cerrado`.

Lo `cerrado` ya no cambia.

## Cálculos con reglas de negocio

Un cálculo que depende de una regla existe una sola vez. Todas las pantallas y reportes usan esa función.

Si dos lugares dan resultados distintos para el mismo ticket, hay un error.

## Bloqueo por intentos

Los intentos fallidos se cuentan por cuenta y se reinician al entrar bien.

La respuesta no revela si el correo existe.

El quinto fallo se responde como 401 y deja la cuenta bloqueada; los intentos durante el bloqueo responden 429.

## Glosario

`ticket`: un problema que reporta un cliente. `comentario`: mensaje dentro de un ticket. `nota interna`: comentario que solo ve soporte.

`SLA`: tiempo prometido para resolver. `vencido`: pasó el SLA y sigue sin resolver.

Usa estas palabras en código, rutas y mensajes. No inventes sinónimos como `caso`, `incidencia` o `issue`.

## Asignación de tickets

Un ticket se asigna a un usuario con rol `agente` o `admin` de la misma empresa. Asignar a un cliente o a alguien de otra empresa es un error 400.

`agenteId` en `null` significa que nadie lo atiende todavía. Se puede volver a dejar en `null`.

## Orden de las listas

Los tickets salen del más nuevo al más viejo. Comentarios e historiales, del más viejo al más nuevo.

Si dos tienen la misma fecha, desempata el `id`, en el mismo sentido.

## Historial de cambios

`GET /tickets/:id/historial` responde `{ datos: [{ id, campo, antes, despues, usuarioId, creadoEn }] }` del más viejo al más nuevo. Solo `agente` y `admin` lo consultan; un `cliente` recibe 403 aunque sea su ticket.

Se registra cada cambio de `estado`, `prioridad`, `agenteId` y `venceEn`, y la creación del ticket con campo `creado`. Si un valor no cambia, no se registra. El cambio del ticket y su registro se guardan juntos o no se guarda ninguno.

## Datos personales

Las respuestas incluyen solo lo que la pantalla necesita. El correo de otra persona no se muestra a un cliente.

En los registros de consola no van correos, contraseñas, tokens ni texto de tickets.

## Comentarios y búsqueda

Cualquier usuario que puede ver un ticket puede comentarlo. Solo `agente` y `admin` crean notas internas; un `cliente` que lo intenta recibe 403. Los clientes no ven notas internas ni las consideran en `GET /buscar`.

`GET /buscar` recibe `q` de al menos 3 caracteres y busca sin distinguir mayúsculas en título, descripción y comentarios visibles, con el formato de lista paginada.

## Fechas límite

Una fecha límite se guarda junto al recurso y se recalcula solo cuando cambia algo de lo que depende.

Todas las respuestas que muestran el recurso muestran la misma fecha límite.

El SLA de las prioridades `baja`, `media` y `alta` cuenta solo horas dentro del horario y la zona horaria de la empresa del ticket, respetando el cambio de horario de verano. Una empresa sin horario propio usa `sla.zona_defecto` y de lunes a viernes de 09:00 a 18:00. Un ticket creado fuera de ese horario empieza a contar en la siguiente apertura. La prioridad `urgente` usa el reloj 24/7 durante `sla.urgente`.

## Reporte de SLA

`GET /reportes/sla?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` y `GET /reportes/sla.csv` con los mismos filtros son solo para `admin` y muestran los tickets de su empresa creados en esos días, ambos incluidos. `desde` y `hasta` son días en la zona horaria de la empresa y respetan el cambio de horario de verano.

Un ticket cumple (`cumplido`) si se resolvió antes de `venceEn`. Si se resolvió tarde cuenta como `vencido`. Si sigue sin resolver y ya venció, cuenta como `vencido`; si sigue en tiempo, cuenta como `en_tiempo` y solo suma a `total`.

El resumen responde `{ total, cumplidos, vencidos, porcentaje, porPrioridad }`, con `{ total, cumplidos, vencidos }` para cada prioridad. `porcentaje` es `cumplidos / total * 100` redondeado a 1 decimal, o `null` sin tickets.

El CSV tiene encabezados `id,titulo,prioridad,estado,creadoEn,venceEn,resultado`, una fila por ticket y el mismo orden de lista.
