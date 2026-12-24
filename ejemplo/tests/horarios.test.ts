import { expect, test } from 'vitest'

import { appConAgente, crearTicket, entrar } from './apoyo.ts'

const HORARIO_TIJUANA = {
  zona: 'America/Tijuana',
  abre: '08:00',
  cierra: '17:00',
  dias: [1, 2, 3, 4, 5],
}

test('cada empresa consulta y actualiza su horario; sin horario usa el de defecto', async () => {
  const { app, admin, headersAgente } = await appConAgente(
    () => new Date('2026-03-02T15:00:00.000Z'),
  )
  const defecto = await app.request('/empresas/mia/horario', { headers: admin })
  expect(defecto.status).toBe(200)
  expect(await defecto.json()).toEqual({
    zona: 'UTC',
    abre: '09:00',
    cierra: '18:00',
    dias: [1, 2, 3, 4, 5],
  })

  const guardado = await app.request('/empresas/mia/horario', {
    method: 'PUT',
    headers: { ...admin, 'Content-Type': 'application/json' },
    body: JSON.stringify(HORARIO_TIJUANA),
  })
  expect(guardado.status).toBe(200)
  expect(await guardado.json()).toEqual(HORARIO_TIJUANA)
  const leido = await app.request('/empresas/mia/horario', { headers: admin })
  expect(await leido.json()).toEqual(HORARIO_TIJUANA)

  const agente = await app.request('/empresas/mia/horario', { headers: headersAgente })
  expect(agente.status).toBe(403)
})

test('el horario rechaza zona, horas y días inválidos', async () => {
  const { app, admin } = await appConAgente(() => new Date('2026-03-02T15:00:00.000Z'))
  const invalidos = [
    { ...HORARIO_TIJUANA, zona: 'Marte/Olimpo' },
    { ...HORARIO_TIJUANA, abre: '8:00' },
    { ...HORARIO_TIJUANA, abre: '18:00', cierra: '08:00' },
    { ...HORARIO_TIJUANA, dias: [] },
    { ...HORARIO_TIJUANA, dias: [7] },
    { ...HORARIO_TIJUANA, dias: [1, 1] },
  ]
  for (const horario of invalidos) {
    const r = await app.request('/empresas/mia/horario', {
      method: 'PUT',
      headers: { ...admin, 'Content-Type': 'application/json' },
      body: JSON.stringify(horario),
    })
    expect(r.status).toBe(400)
  }
})

test('el SLA usa la zona y el horario de la empresa respetando el cambio de horario de verano', async () => {
  const { app, admin } = await appConAgente(() => new Date('2026-03-06T20:00:00.000Z'))
  await app.request('/empresas/mia/horario', {
    method: 'PUT',
    headers: { ...admin, 'Content-Type': 'application/json' },
    body: JSON.stringify(HORARIO_TIJUANA),
  })
  const ana = await entrar(app, 'ana@demo.test')
  const ticket = await crearTicket(app, ana, { prioridad: 'alta' })
  expect(ticket.venceEn).toBe('2026-03-09T18:00:00.000Z')
})

test('al cambiar el horario se recalculan solo los tickets abiertos y en proceso', async () => {
  const { app, admin, headersAgente } = await appConAgente(
    () => new Date('2026-03-02T15:00:00.000Z'),
  )
  const ana = await entrar(app, 'ana@demo.test')
  const abierto = await crearTicket(app, ana, { titulo: 'Abierto', prioridad: 'alta' })
  const enProceso = await crearTicket(app, ana, { titulo: 'En proceso', prioridad: 'alta' })
  const resuelto = await crearTicket(app, ana, { titulo: 'Resuelto', prioridad: 'alta' })
  expect(abierto.venceEn).toBe('2026-03-03T14:00:00.000Z')

  for (const [id, estado] of [
    [enProceso.id, 'en_proceso'],
    [resuelto.id, 'resuelto'],
  ] as const) {
    const r = await app.request(`/tickets/${id}`, {
      method: 'PATCH',
      headers: { ...headersAgente, 'Content-Type': 'application/json' },
      body: JSON.stringify({ estado }),
    })
    expect(r.status).toBe(200)
  }

  const cambio = await app.request('/empresas/mia/horario', {
    method: 'PUT',
    headers: { ...admin, 'Content-Type': 'application/json' },
    body: JSON.stringify(HORARIO_TIJUANA),
  })
  expect(cambio.status).toBe(200)

  const vence = async (id: number): Promise<string> => {
    const r = await app.request(`/tickets/${id}`, { headers: admin })
    return ((await r.json()) as { venceEn: string }).venceEn
  }
  expect(await vence(abierto.id)).toBe('2026-03-03T00:00:00.000Z')
  expect(await vence(enProceso.id)).toBe('2026-03-03T00:00:00.000Z')
  expect(await vence(resuelto.id)).toBe('2026-03-03T14:00:00.000Z')
})

test('el reporte toma desde y hasta como días de la empresa respetando el horario de verano', async () => {
  let ahora = new Date('2026-03-08T07:30:00.000Z')
  const { app, admin } = await appConAgente(() => ahora)
  await app.request('/empresas/mia/horario', {
    method: 'PUT',
    headers: { ...admin, 'Content-Type': 'application/json' },
    body: JSON.stringify(HORARIO_TIJUANA),
  })

  const crearEn = async (fecha: Date): Promise<void> => {
    ahora = fecha
    const ana = await entrar(app, 'ana@demo.test')
    await crearTicket(app, ana, { titulo: `Ticket ${fecha.toISOString()}` })
  }
  await crearEn(new Date('2026-03-08T07:30:00.000Z'))
  await crearEn(new Date('2026-03-08T08:30:00.000Z'))
  await crearEn(new Date('2026-03-09T06:30:00.000Z'))
  await crearEn(new Date('2026-03-09T08:30:00.000Z'))

  ahora = new Date('2026-03-10T15:00:00.000Z')
  const adminTarde = await entrar(app, 'admin@empresa.test')
  const dia8 = await app.request('/reportes/sla?desde=2026-03-08&hasta=2026-03-08', {
    headers: adminTarde,
  })
  expect(await dia8.json()).toMatchObject({ total: 2 })
  const dia7 = await app.request('/reportes/sla?desde=2026-03-07&hasta=2026-03-07', {
    headers: adminTarde,
  })
  expect(await dia7.json()).toMatchObject({ total: 1 })
  const dia9 = await app.request('/reportes/sla?desde=2026-03-09&hasta=2026-03-09', {
    headers: adminTarde,
  })
  expect(await dia9.json()).toMatchObject({ total: 1 })
})
