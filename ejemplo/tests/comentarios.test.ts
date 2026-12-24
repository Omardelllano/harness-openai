import { expect, test } from 'vitest'
import { crearApp } from '../src/app.ts'
import { appConAgente, crearComentario, crearTicket, entrar } from './apoyo.ts'

async function idDeUsuario(
  app: ReturnType<typeof crearApp>,
  headers: Record<string, string>,
): Promise<number> {
  const r = await app.request('/auth/yo', { headers })
  return ((await r.json()) as { id: number }).id
}

test('un cliente crea un comentario público en su ticket', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  const ana = await entrar(app, 'ana@demo.test')
  const anaId = await idDeUsuario(app, ana)
  const { id } = await crearTicket(app, ana)
  ahora = new Date('2026-03-02T16:00:00.000Z')

  const r = await app.request(`/tickets/${id}/comentarios`, {
    method: 'POST',
    headers: { ...ana, 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: 'Sigo sin poder entrar.' }),
  })
  expect(r.status).toBe(201)
  expect(await r.json()).toEqual({
    id: 1,
    texto: 'Sigo sin poder entrar.',
    interno: false,
    autorId: anaId,
    creadoEn: '2026-03-02T16:00:00.000Z',
  })
})

test('solo agente y admin crean notas internas', async () => {
  const { app, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana)

  const r = await app.request(`/tickets/${id}/comentarios`, {
    method: 'POST',
    headers: { ...ana, 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: 'Nota de cliente', interno: true }),
  })
  expect(r.status).toBe(403)

  const interna = await crearComentario(app, headersAgente, id, {
    texto: 'Revisar credenciales',
    interno: true,
  })
  expect(interna.interno).toBe(true)
})

test('no se puede comentar un ticket que no existe o no es visible', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  const leo = await entrar(app, 'leo@demo.test')
  const { id } = await crearTicket(app, ana)

  const ajeno = await app.request(`/tickets/${id}/comentarios`, {
    method: 'POST',
    headers: { ...leo, 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: 'Hola' }),
  })
  expect(ajeno.status).toBe(404)
  const inexistente = await app.request('/tickets/999/comentarios', {
    method: 'POST',
    headers: { ...ana, 'Content-Type': 'application/json' },
    body: JSON.stringify({ texto: 'Hola' }),
  })
  expect(inexistente.status).toBe(404)
})

test('los comentarios salen del más viejo al más nuevo y paginan', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana)

  const primero = await crearComentario(app, ana, id, { texto: 'Primero' })
  const segundo = await crearComentario(app, ana, id, { texto: 'Segundo' })
  ahora = new Date('2026-03-02T16:00:00.000Z')
  const tercero = await crearComentario(app, ana, id, { texto: 'Tercero' })

  const r = await app.request(`/tickets/${id}/comentarios?pagina=1&porPagina=2`, {
    headers: ana,
  })
  expect(r.status).toBe(200)
  expect(await r.json()).toEqual({
    datos: [primero, segundo],
    total: 3,
    pagina: 1,
    porPagina: 2,
  })
  const segunda = await app.request(`/tickets/${id}/comentarios?pagina=2&porPagina=2`, {
    headers: ana,
  })
  expect(await segunda.json()).toEqual({
    datos: [tercero],
    total: 3,
    pagina: 2,
    porPagina: 2,
  })
  for (const query of ['porPagina=0', 'porPagina=101', 'pagina=0', 'porPagina=uno']) {
    const malo = await app.request(`/tickets/${id}/comentarios?${query}`, { headers: ana })
    expect(malo.status).toBe(400)
  }
})

test('el cliente no ve notas internas y soporte sí', async () => {
  const { app, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const { id } = await crearTicket(app, ana)
  const publico = await crearComentario(app, ana, id, { texto: 'Público' })
  const interna = await crearComentario(app, headersAgente, id, {
    texto: 'Interna',
    interno: true,
  })

  const cliente = await app.request(`/tickets/${id}/comentarios`, { headers: ana })
  expect(await cliente.json()).toEqual({
    datos: [publico],
    total: 1,
    pagina: 1,
    porPagina: 20,
  })
  const agente = await app.request(`/tickets/${id}/comentarios`, { headers: headersAgente })
  expect(await agente.json()).toEqual({
    datos: [publico, interna],
    total: 2,
    pagina: 1,
    porPagina: 20,
  })
})
