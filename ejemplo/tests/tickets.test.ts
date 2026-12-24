import { scryptSync } from 'node:crypto'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

import { expect, test } from 'vitest'
import { crearApp } from '../src/app.ts'
import { appConAgente, crearTicket, entrar, PASSWORD, type App } from './apoyo.ts'

const ADMIN = { email: 'admin@demo.test', password: 'clave-admin-10', nombre: 'Admin' }

test('un cliente crea un ticket abierto y sin agente', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  const ana = await entrar(app, 'ana@demo.test')
  const r = await app.request('/tickets', {
    method: 'POST',
    headers: { ...ana, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      titulo: 'No entra al sistema',
      descripcion: 'Aparece un error al iniciar sesión.',
      prioridad: 'alta',
    }),
  })
  expect(r.status).toBe(201)
  expect(await r.json()).toEqual({
    id: 1,
    titulo: 'No entra al sistema',
    descripcion: 'Aparece un error al iniciar sesión.',
    prioridad: 'alta',
    estado: 'abierto',
    clienteId: 1,
    agenteId: null,
    creadoEn: '2026-03-02T15:00:00.000Z',
    venceEn: '2026-03-03T14:00:00.000Z',
    vencido: false,
  })
})

test('un agente no puede crear tickets', async () => {
  const { app, headersAgente } = await appConAgente()
  const r = await app.request('/tickets', {
    method: 'POST',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ titulo: 'Hola', descripcion: 'Detalle', prioridad: 'baja' }),
  })
  expect(r.status).toBe(403)
})

test('crear ticket valida prioridad y datos faltantes', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  const r = await app.request('/tickets', {
    method: 'POST',
    headers: { ...ana, 'Content-Type': 'application/json' },
    body: JSON.stringify({ titulo: 'Hola', descripcion: 'Detalle', prioridad: 'critica' }),
  })
  expect(r.status).toBe(400)
  const sinTitulo = await app.request('/tickets', {
    method: 'POST',
    headers: { ...ana, 'Content-Type': 'application/json' },
    body: JSON.stringify({ descripcion: 'Detalle', prioridad: 'baja' }),
  })
  expect(sinTitulo.status).toBe(400)
})

test('cada cliente ve solo su ticket; agente y admin ven cualquiera', async () => {
  const { app, admin, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const leo = await entrar(app, 'leo@demo.test')
  const { id } = await crearTicket(app, ana)

  expect((await app.request(`/tickets/${id}`, { headers: ana })).status).toBe(200)
  expect((await app.request(`/tickets/${id}`, { headers: leo })).status).toBe(404)
  expect((await app.request(`/tickets/${id}`, { headers: headersAgente })).status).toBe(200)
  expect((await app.request(`/tickets/${id}`, { headers: admin })).status).toBe(200)
  expect((await app.request('/tickets/999', { headers: ana })).status).toBe(404)
  expect((await app.request('/tickets/abc', { headers: ana })).status).toBe(400)
})

test('la lista se ordena del más nuevo al más viejo y pagina con total', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  const ana = await entrar(app, 'ana@demo.test')
  const primero = await crearTicket(app, ana, { titulo: 'Primero' })
  const segundo = await crearTicket(app, ana, { titulo: 'Segundo' })
  ahora = new Date('2026-03-02T16:00:00.000Z')
  const tercero = await crearTicket(app, ana, { titulo: 'Tercero' })

  const r = await app.request('/tickets?pagina=1&porPagina=2', { headers: ana })
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({
    datos: [tercero, segundo],
    total: 3,
    pagina: 1,
    porPagina: 2,
  })
  const segunda = await app.request('/tickets?pagina=2&porPagina=2', { headers: ana })
  expect(await segunda.json()).toEqual({
    datos: [primero],
    total: 3,
    pagina: 2,
    porPagina: 2,
  })
})

test('la lista desempata por id cuando dos tickets tienen la misma fecha', async () => {
  const app = crearApp({ ahora: () => new Date('2026-03-02T15:00:00.000Z') })
  const ana = await entrar(app, 'ana@demo.test')
  const primero = await crearTicket(app, ana, { titulo: 'Primero' })
  const segundo = await crearTicket(app, ana, { titulo: 'Segundo' })
  const r = await app.request('/tickets', { headers: ana })
  const cuerpo = (await r.json()) as { datos: { id: number }[] }
  expect(cuerpo.datos.map((t) => t.id)).toEqual([segundo.id, primero.id])
})

test('la lista filtra por estado y prioridad y el cliente solo ve los suyos', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  const leo = await entrar(app, 'leo@demo.test')
  await crearTicket(app, ana, { prioridad: 'alta' })
  const media = await crearTicket(app, ana, { prioridad: 'media' })
  await crearTicket(app, leo, { prioridad: 'alta' })

  const r = await app.request('/tickets?prioridad=media', { headers: ana })
  expect(await r.json()).toEqual({
    datos: [media],
    total: 1,
    pagina: 1,
    porPagina: 20,
  })
  const otra = await app.request('/tickets?estado=en_proceso', { headers: ana })
  expect(await otra.json()).toEqual({ datos: [], total: 0, pagina: 1, porPagina: 20 })
})

test('la paginación rechaza valores fuera de rango', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  for (const query of ['porPagina=0', 'porPagina=101', 'pagina=0', 'porPagina=uno']) {
    const r = await app.request(`/tickets?${query}`, { headers: ana })
    expect(r.status).toBe(400)
  }
})

test('un agente cambia estado y asignación de un ticket', async () => {
  const { app, admin, agente, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana)

  const r = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'en_proceso', agenteId: agente.id }),
  })
  expect(r.status).toBe(200)
  const ticket = (await r.json()) as { estado: string; agenteId: number | null }
  expect(ticket.estado).toBe('en_proceso')
  expect(ticket.agenteId).toBe(agente.id)

  const adminAsignado = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agenteId: null }),
  })
  expect(((await adminAsignado.json()) as { agenteId: number | null }).agenteId).toBeNull()
  const adminId = await idDeUsuario(app, 'admin@empresa.test')
  const conAdmin = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agenteId: adminId }),
  })
  expect(conAdmin.status).toBe(200)
  expect(admin).toBeTruthy()
})

test('no se puede asignar un ticket a un cliente', async () => {
  const { app, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana)
  const anaId = await idDeUsuario(app, 'ana@demo.test')
  const r = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agenteId: anaId }),
  })
  expect(r.status).toBe(400)
})

test('un cliente no puede cambiar un ticket: 403 el suyo, 404 el de otro', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  const leo = await entrar(app, 'leo@demo.test')
  const { id } = await crearTicket(app, ana)

  const propio = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...ana, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'cerrado' }),
  })
  expect(propio.status).toBe(403)
  const ajeno = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...leo, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'cerrado' }),
  })
  expect(ajeno.status).toBe(404)
})

test('un ticket cerrado ya no cambia', async () => {
  const { app, headersAgente, admin } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana)
  const cerrar = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'cerrado' }),
  })
  expect(cerrar.status).toBe(200)
  const r = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...(admin as Record<string, string>), 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'abierto' }),
  })
  expect(r.status).toBe(409)
})

test('cambiar un ticket valida estado y agente inexistente', async () => {
  const { app, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana)
  const estadoMalo = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'cancelado' }),
  })
  expect(estadoMalo.status).toBe(400)
  const agenteMalo = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agenteId: 999 }),
  })
  expect(agenteMalo.status).toBe(400)
})

test('cada prioridad calcula su fecha límite desde la creación', async () => {
  const app = crearApp({ ahora: () => new Date('2026-03-02T15:00:00.000Z') })
  const ana = await entrar(app, 'ana@demo.test')
  const alta = await crearTicket(app, ana, { prioridad: 'alta' })
  const media = await crearTicket(app, ana, { prioridad: 'media' })
  const baja = await crearTicket(app, ana, { prioridad: 'baja' })
  const urgente = await crearTicket(app, ana, { prioridad: 'urgente' })
  expect(alta.venceEn).toBe('2026-03-03T14:00:00.000Z')
  expect(media.venceEn).toBe('2026-03-05T12:00:00.000Z')
  expect(baja.venceEn).toBe('2026-03-12T15:00:00.000Z')
  expect(urgente.venceEn).toBe('2026-03-02T19:00:00.000Z')
  expect(alta.vencido).toBe(false)
  expect(media.vencido).toBe(false)
  expect(baja.vencido).toBe(false)
  expect(urgente.vencido).toBe(false)
})

test('una prioridad laboral creada fuera de horario empieza en la siguiente apertura', async () => {
  let ahora = new Date('2026-03-06T19:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  const ana = await entrar(app, 'ana@demo.test')
  const viernes = await crearTicket(app, ana, { prioridad: 'alta' })
  expect(viernes.venceEn).toBe('2026-03-09T17:00:00.000Z')

  ahora = new Date('2026-03-07T12:00:00.000Z')
  const sesionSabado = await entrar(app, 'ana@demo.test')
  const sabado = await crearTicket(app, sesionSabado, { prioridad: 'media' })
  expect(sabado.venceEn).toBe('2026-03-11T15:00:00.000Z')

  ahora = new Date('2026-03-09T07:00:00.000Z')
  const sesionLunes = await entrar(app, 'ana@demo.test')
  const antesDeAbrir = await crearTicket(app, sesionLunes, { prioridad: 'alta' })
  expect(antesDeAbrir.venceEn).toBe('2026-03-09T17:00:00.000Z')
})

test('la prioridad urgente corre 24/7 también fuera de horario', async () => {
  const app = crearApp({ ahora: () => new Date('2026-03-07T20:00:00.000Z') })
  const ana = await entrar(app, 'ana@demo.test')
  const ticket = await crearTicket(app, ana, { prioridad: 'urgente' })
  expect(ticket.venceEn).toBe('2026-03-08T00:00:00.000Z')
})

test('un ticket vence al pasar su fecha límite salvo que esté resuelto o cerrado', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const { app } = await appConAgente(() => ahora)
  const ana = await entrar(app, 'ana@demo.test')
  const abierto = await crearTicket(app, ana, { titulo: 'Sigue abierto', prioridad: 'alta' })
  const resuelto = await crearTicket(app, ana, { titulo: 'Se resuelve', prioridad: 'alta' })

  ahora = new Date('2026-03-03T14:00:01.000Z')
  const sesionAna = await entrar(app, 'ana@demo.test')
  const sesionAgente = await entrar(app, 'agente@demo.test')
  const res = await app.request(`/tickets/${resuelto.id}`, {
    method: 'PATCH',
    headers: { ...sesionAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'resuelto' }),
  })
  expect(((await res.json()) as { vencido: boolean }).vencido).toBe(false)

  const detalle = (await (
    await app.request(`/tickets/${abierto.id}`, { headers: sesionAna })
  ).json()) as { vencido: boolean }
  expect(detalle.vencido).toBe(true)

  const vencidos = (await (
    await app.request('/tickets?vencido=true', { headers: sesionAna })
  ).json()) as { datos: { id: number }[]; total: number }
  expect(vencidos.datos.map((t) => t.id)).toEqual([abierto.id])
  expect(vencidos.total).toBe(1)
  const noVencidos = (await (
    await app.request('/tickets?vencido=false', { headers: sesionAna })
  ).json()) as { datos: { id: number }[]; total: number }
  expect(noVencidos.datos.map((t) => t.id)).toEqual([resuelto.id])
  expect(noVencidos.total).toBe(1)
  expect((await app.request('/tickets?vencido=quizas', { headers: sesionAna })).status).toBe(400)
})

test('cambiar la prioridad recalcula la fecha límite desde la creación', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const { app } = await appConAgente(() => ahora)
  const ana = await entrar(app, 'ana@demo.test')
  const ticket = await crearTicket(app, ana, { prioridad: 'baja' })
  expect(ticket.venceEn).toBe('2026-03-12T15:00:00.000Z')

  ahora = new Date('2026-03-02T17:00:00.000Z')
  const sesionAgente = await entrar(app, 'agente@demo.test')
  const r = await app.request(`/tickets/${ticket.id}`, {
    method: 'PATCH',
    headers: { ...sesionAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prioridad: 'alta' }),
  })
  expect(r.status).toBe(200)
  const actualizado = (await r.json()) as { prioridad: string; venceEn: string; vencido: boolean }
  expect(actualizado.prioridad).toBe('alta')
  expect(actualizado.venceEn).toBe('2026-03-03T14:00:00.000Z')
  expect(actualizado.vencido).toBe(false)

  const invalido = await app.request(`/tickets/${ticket.id}`, {
    method: 'PATCH',
    headers: { ...sesionAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prioridad: 'critica' }),
  })
  expect(invalido.status).toBe(400)
})

test('la búsqueda también devuelve la fecha límite y si está vencido', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  const ana = await entrar(app, 'ana@demo.test')
  const ticket = await crearTicket(app, ana, { titulo: 'Clave vencida', prioridad: 'alta' })
  ahora = new Date('2026-03-03T14:00:01.000Z')
  const sesion = await entrar(app, 'ana@demo.test')
  const r = await (
    await app.request('/buscar?q=Clave', { headers: sesion })
  ).json()
  expect(r).toEqual({
    datos: [{ ...ticket, vencido: true }],
    total: 1,
    pagina: 1,
    porPagina: 20,
  })
})

test('la migración recalcula el SLA de los tickets abiertos y en proceso', async () => {
  const ruta = path.join('.tmp', 'migracion-sla.db')
  rmSync(ruta, { force: true })
  const base = new DatabaseSync(ruta)
  base.exec(`
    CREATE TABLE usuarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      nombre TEXT NOT NULL,
      rol TEXT NOT NULL CHECK (rol IN ('cliente', 'agente', 'admin')),
      intentos_fallidos INTEGER NOT NULL DEFAULT 0,
      bloqueado_hasta TEXT
    );
    CREATE TABLE sesiones (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      token_hash TEXT NOT NULL UNIQUE,
      expira_en TEXT NOT NULL
    );
    CREATE TABLE tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      titulo TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      prioridad TEXT NOT NULL CHECK (prioridad IN ('baja', 'media', 'alta')),
      estado TEXT NOT NULL DEFAULT 'abierto'
        CHECK (estado IN ('abierto', 'en_proceso', 'resuelto', 'cerrado')),
      cliente_id INTEGER NOT NULL REFERENCES usuarios(id),
      agente_id INTEGER REFERENCES usuarios(id),
      creado_en TEXT NOT NULL,
      vence_en TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE comentarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticket_id INTEGER NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
      texto TEXT NOT NULL,
      interno INTEGER NOT NULL DEFAULT 0 CHECK (interno IN (0, 1)),
      autor_id INTEGER NOT NULL REFERENCES usuarios(id),
      creado_en TEXT NOT NULL
    );
    PRAGMA user_version = 4;
  `)
  base
    .prepare(
      `INSERT INTO usuarios (id, email, password_hash, password_salt, nombre, rol)
       VALUES (1, 'cliente@demo.test', 'x', 'x', 'Cliente', 'cliente')`,
    )
    .run()
  const sal = Buffer.alloc(16, 1)
  const hash = scryptSync(ADMIN.password, sal, 64).toString('hex')
  base
    .prepare(
      `INSERT INTO usuarios (id, email, password_hash, password_salt, nombre, rol)
       VALUES (2, ?, ?, ?, 'Admin', 'admin')`,
    )
    .run(ADMIN.email, hash, sal.toString('hex'))
  const insertar = base.prepare(
    `INSERT INTO tickets
       (id, titulo, descripcion, prioridad, estado, cliente_id, agente_id, creado_en, vence_en)
     VALUES (?, ?, ?, ?, ?, 1, NULL, ?, ?)`,
  )
  insertar.run(1, 'Abierto', 'Detalle', 'alta', 'abierto', '2026-03-06T19:00:00.000Z', 'viejo')
  insertar.run(2, 'En proceso', 'Detalle', 'media', 'en_proceso', '2026-03-02T15:00:00.000Z', 'viejo')
  insertar.run(
    3,
    'Resuelto',
    'Detalle',
    'alta',
    'resuelto',
    '2026-03-02T15:00:00.000Z',
    '2026-03-02T23:00:00.000Z',
  )
  insertar.run(
    4,
    'Cerrado',
    'Detalle',
    'baja',
    'cerrado',
    '2026-03-02T15:00:00.000Z',
    '2026-03-05T15:00:00.000Z',
  )
  base.close()
  const app = crearApp({ db: ruta })
  const admin = await entrar(app, ADMIN.email, ADMIN.password)
  const yo = await app.request('/auth/yo', { headers: admin })
  expect(await yo.json()).toMatchObject({ rol: 'admin', empresaId: 1 })
  const abierto = (await (await app.request('/tickets/1', { headers: admin })).json()) as {
    venceEn: string
  }
  const enProceso = (await (await app.request('/tickets/2', { headers: admin })).json()) as {
    venceEn: string
  }
  const resuelto = (await (await app.request('/tickets/3', { headers: admin })).json()) as {
    venceEn: string
  }
  const cerrado = (await (await app.request('/tickets/4', { headers: admin })).json()) as {
    venceEn: string
  }
  expect(abierto.venceEn).toBe('2026-03-09T17:00:00.000Z')
  expect(enProceso.venceEn).toBe('2026-03-05T12:00:00.000Z')
  expect(resuelto.venceEn).toBe('2026-03-02T23:00:00.000Z')
  expect(cerrado.venceEn).toBe('2026-03-05T15:00:00.000Z')
})

async function idDeUsuario(app: App, email: string): Promise<number> {
  const headers = await entrar(app, email, PASSWORD)
  const r = await app.request('/auth/yo', { headers })
  return ((await r.json()) as { id: number }).id
}
