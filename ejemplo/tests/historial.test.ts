import { expect, test } from 'vitest'
import { crearApp } from '../src/app.ts'
import { appConAgente, crearTicket, entrar } from './apoyo.ts'

async function idDeUsuario(
  app: ReturnType<typeof crearApp>,
  headers: Record<string, string>,
): Promise<number> {
  const r = await app.request('/auth/yo', { headers })
  return ((await r.json()) as { id: number }).id
}

test('crear un ticket registra su creación en el historial', async () => {
  const ahora = new Date('2026-03-02T15:00:00.000Z')
  const { app, headersAgente } = await appConAgente(() => ahora)
  const ana = await entrar(app, 'ana@demo.test')
  const anaId = await idDeUsuario(app, ana)
  const { id } = await crearTicket(app, ana)

  const r = await app.request(`/tickets/${id}/historial`, { headers: headersAgente })
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({
    datos: [
      {
        id: 1,
        campo: 'creado',
        antes: null,
        despues: '2026-03-02T15:00:00.000Z',
        usuarioId: anaId,
        creadoEn: '2026-03-02T15:00:00.000Z',
      },
    ],
  })
})

test('el historial guarda cada cambio real del más viejo al más nuevo', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const { app, headersAgente, agente } = await appConAgente(() => ahora)
  const ana = await entrar(app, 'ana@demo.test')
  const anaId = await idDeUsuario(app, ana)
  const ticket = await crearTicket(app, ana, { prioridad: 'baja' })
  const agenteId = await idDeUsuario(app, headersAgente)

  ahora = new Date('2026-03-02T17:00:00.000Z')
  const cambiar = await app.request(`/tickets/${ticket.id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'en_proceso', prioridad: 'alta', agenteId: agente.id }),
  })
  expect(cambiar.status).toBe(200)

  ahora = new Date('2026-03-02T18:00:00.000Z')
  const mismo = await app.request(`/tickets/${ticket.id}`, {
    method: 'PATCH',
    headers: { ...headersAgente, 'Content-Type': 'application/json' },
    body: JSON.stringify({ estado: 'en_proceso', prioridad: 'alta', agenteId: agente.id }),
  })
  expect(mismo.status).toBe(200)

  const r = await app.request(`/tickets/${ticket.id}/historial`, { headers: headersAgente })
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({
    datos: [
      {
        id: 1,
        campo: 'creado',
        antes: null,
        despues: '2026-03-02T15:00:00.000Z',
        usuarioId: anaId,
        creadoEn: '2026-03-02T15:00:00.000Z',
      },
      {
        id: 2,
        campo: 'estado',
        antes: 'abierto',
        despues: 'en_proceso',
        usuarioId: agenteId,
        creadoEn: '2026-03-02T17:00:00.000Z',
      },
      {
        id: 3,
        campo: 'prioridad',
        antes: 'baja',
        despues: 'alta',
        usuarioId: agenteId,
        creadoEn: '2026-03-02T17:00:00.000Z',
      },
      {
        id: 4,
        campo: 'agenteId',
        antes: null,
        despues: String(agente.id),
        usuarioId: agenteId,
        creadoEn: '2026-03-02T17:00:00.000Z',
      },
      {
        id: 5,
        campo: 'venceEn',
        antes: '2026-03-12T15:00:00.000Z',
        despues: '2026-03-03T14:00:00.000Z',
        usuarioId: agenteId,
        creadoEn: '2026-03-02T17:00:00.000Z',
      },
    ],
  })
})

test('solo agente y admin ven el historial de un ticket visible', async () => {
  const { app, admin, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const leo = await entrar(app, 'leo@demo.test')
  const { id } = await crearTicket(app, ana)

  expect((await app.request(`/tickets/${id}/historial`, { headers: headersAgente })).status).toBe(200)
  expect((await app.request(`/tickets/${id}/historial`, { headers: admin })).status).toBe(200)
  expect((await app.request(`/tickets/${id}/historial`, { headers: ana })).status).toBe(403)
  expect((await app.request(`/tickets/${id}/historial`, { headers: leo })).status).toBe(404)
  expect((await app.request('/tickets/999/historial', { headers: ana })).status).toBe(404)
  expect((await app.request(`/tickets/${id}/historial`)).status).toBe(401)
})
