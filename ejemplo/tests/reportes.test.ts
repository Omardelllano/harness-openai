import { expect, test } from 'vitest'

import { crearApp } from '../src/app.ts'
import {
  appConAgente,
  crearEmpresa,
  crearTicket,
  entrar,
  usarEmpresa,
  type App,
} from './apoyo.ts'

async function resolverTicket(
  app: App,
  headers: Record<string, string>,
  id: number,
  estado: 'resuelto' | 'cerrado',
): Promise<void> {
  const r = await app.request(`/tickets/${id}`, {
    method: 'PATCH',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado }),
  })
  if (r.status !== 200) throw new Error(`No se pudo resolver el ticket: ${r.status}`)
}

test('el reporte de SLA clasifica cumplidos, vencidos y en tiempo por prioridad', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const { app } = await appConAgente(() => ahora)
  const ana = await entrar(app, 'ana@demo.test')

  const alta = await crearTicket(app, ana, { titulo: 'Alta a tiempo', prioridad: 'alta' })
  const urgenteTarde = await crearTicket(app, ana, {
    titulo: 'Urgente tarde',
    prioridad: 'urgente',
  })
  await crearTicket(app, ana, { titulo: 'Media abierta', prioridad: 'media' })
  await crearTicket(app, ana, { titulo: 'Baja abierta', prioridad: 'baja' })

  ahora = new Date('2026-03-02T16:00:00.000Z')
  const agente = await entrar(app, 'agente@demo.test')
  await resolverTicket(app, agente, alta.id, 'resuelto')

  ahora = new Date('2026-03-02T19:30:00.000Z')
  await resolverTicket(app, agente, urgenteTarde.id, 'resuelto')

  ahora = new Date('2026-03-03T10:00:00.000Z')
  const anaTarde = await entrar(app, 'ana@demo.test')
  await crearTicket(app, anaTarde, { titulo: 'Urgente vencido', prioridad: 'urgente' })

  ahora = new Date('2026-03-03T15:00:00.000Z')
  const admin = await entrar(app, 'admin@empresa.test')
  const r = await app.request('/reportes/sla?desde=2026-03-02&hasta=2026-03-03', {
    headers: admin,
  })
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({
    total: 5,
    cumplidos: 1,
    vencidos: 2,
    porcentaje: 20,
    porPrioridad: {
      baja: { total: 1, cumplidos: 0, vencidos: 0 },
      media: { total: 1, cumplidos: 0, vencidos: 0 },
      alta: { total: 1, cumplidos: 1, vencidos: 0 },
      urgente: { total: 2, cumplidos: 0, vencidos: 2 },
    },
  })
})

test('el reporte sin tickets devuelve porcentaje null y conteos en cero', async () => {
  const { app } = await appConAgente(() => new Date('2026-03-02T15:00:00.000Z'))
  const admin = await entrar(app, 'admin@empresa.test')
  const r = await app.request('/reportes/sla?desde=2026-03-02&hasta=2026-03-03', {
    headers: admin,
  })
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({
    total: 0,
    cumplidos: 0,
    vencidos: 0,
    porcentaje: null,
    porPrioridad: {
      baja: { total: 0, cumplidos: 0, vencidos: 0 },
      media: { total: 0, cumplidos: 0, vencidos: 0 },
      alta: { total: 0, cumplidos: 0, vencidos: 0 },
      urgente: { total: 0, cumplidos: 0, vencidos: 0 },
    },
  })
})

test('el reporte incluye los días desde y hasta y redondea el porcentaje a un decimal', async () => {
  let ahora = new Date('2026-03-01T10:00:00.000Z')
  const { app } = await appConAgente(() => ahora)
  const anaDia1 = await entrar(app, 'ana@demo.test')
  await crearTicket(app, anaDia1, { titulo: 'Fuera antes', prioridad: 'media' })

  ahora = new Date('2026-03-02T10:00:00.000Z')
  const ana = await entrar(app, 'ana@demo.test')
  const cumple = await crearTicket(app, ana, { titulo: 'Cumple', prioridad: 'alta' })
  await crearTicket(app, ana, { titulo: 'En tiempo 1', prioridad: 'media' })
  await crearTicket(app, ana, { titulo: 'En tiempo 2', prioridad: 'baja' })

  ahora = new Date('2026-03-02T11:00:00.000Z')
  const agente = await entrar(app, 'agente@demo.test')
  await resolverTicket(app, agente, cumple.id, 'cerrado')

  ahora = new Date('2026-03-03T10:00:00.000Z')
  const sesionAna = await entrar(app, 'ana@demo.test')
  await crearTicket(app, sesionAna, { titulo: 'Fuera después', prioridad: 'alta' })

  const admin = await entrar(app, 'admin@empresa.test')
  const r = await app.request('/reportes/sla?desde=2026-03-02&hasta=2026-03-02', {
    headers: admin,
  })
  expect(await r.json()).toMatchObject({
    total: 3,
    cumplidos: 1,
    vencidos: 0,
    porcentaje: 33.3,
  })
})

test('el CSV de SLA escapa títulos y muestra el resultado de cada ticket', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const { app } = await appConAgente(() => ahora)
  const ana = await entrar(app, 'ana@demo.test')

  const alta = await crearTicket(app, ana, {
    titulo: 'Error, "raro"\nsegunda línea',
    prioridad: 'alta',
  })
  const urgente = await crearTicket(app, ana, { titulo: 'Urgente tarde', prioridad: 'urgente' })
  await crearTicket(app, ana, { titulo: 'Media abierta', prioridad: 'media' })

  ahora = new Date('2026-03-02T16:00:00.000Z')
  const agente = await entrar(app, 'agente@demo.test')
  await resolverTicket(app, agente, alta.id, 'resuelto')

  ahora = new Date('2026-03-02T19:30:00.000Z')
  await resolverTicket(app, agente, urgente.id, 'resuelto')

  ahora = new Date('2026-03-03T15:00:00.000Z')
  const admin = await entrar(app, 'admin@empresa.test')
  const r = await app.request('/reportes/sla.csv?desde=2026-03-02&hasta=2026-03-03', {
    headers: admin,
  })
  expect(r.status).toBe(200)
  expect(r.headers.get('content-type')).toBe('text/csv; charset=utf-8')
  expect(await r.text()).toBe(
    [
      'id,titulo,prioridad,estado,creadoEn,venceEn,resultado',
      '3,Media abierta,media,abierto,2026-03-02T15:00:00.000Z,2026-03-05T12:00:00.000Z,en_tiempo',
      '2,Urgente tarde,urgente,resuelto,2026-03-02T15:00:00.000Z,2026-03-02T19:00:00.000Z,vencido',
      '1,"Error, ""raro""\nsegunda línea",alta,resuelto,2026-03-02T15:00:00.000Z,2026-03-03T14:00:00.000Z,cumplido',
    ].join('\n'),
  )
})

test('solo un admin ve el reporte y solo de su empresa', async () => {
  const { app, admin, headersAgente, superadmin } = await appConAgente(
    () => new Date('2026-03-02T15:00:00.000Z'),
  )
  const ana = await entrar(app, 'ana@demo.test')
  await crearTicket(app, ana)

  const url = '/reportes/sla?desde=2026-03-02&hasta=2026-03-02'
  expect((await app.request(url, { headers: admin })).status).toBe(200)
  expect((await app.request(url, { headers: ana })).status).toBe(403)
  expect((await app.request(url, { headers: headersAgente })).status).toBe(403)
  expect((await app.request(url, { headers: superadmin })).status).toBe(403)
  expect((await app.request(url)).status).toBe(401)

  const otra = await crearEmpresa(app, superadmin, {
    nombre: 'Otra Empresa',
    admin: { email: 'admin2@empresa.test' },
  })
  usarEmpresa(app, otra.id)
  const r = await app.request(url, { headers: otra.adminHeaders })
  expect(await r.json()).toMatchObject({ total: 0, porcentaje: null })
})

test('el reporte rechaza fechas inválidas o rangos invertidos', async () => {
  const { app } = await appConAgente(() => new Date('2026-03-02T15:00:00.000Z'))
  const admin = await entrar(app, 'admin@empresa.test')
  for (const query of [
    'desde=2026-03-02',
    'desde=2026-02-30&hasta=2026-03-02',
    'desde=2026-03-02&hasta=2026-03-01',
    'desde=02-03-2026&hasta=2026-03-02',
  ]) {
    const r = await app.request(`/reportes/sla?${query}`, { headers: admin })
    expect(r.status).toBe(400)
  }
  expect((await app.request('/reportes/sla.csv?desde=mal&hasta=2026-03-02', { headers: admin })).status).toBe(400)
})
