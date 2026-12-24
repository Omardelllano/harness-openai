import { expect, test } from 'vitest'
import { crearApp } from '../src/app.ts'
import { appConAgente, crearComentario, crearTicket, entrar } from './apoyo.ts'

test('busca en título, descripción y comentarios sin distinguir mayúsculas', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  const porTitulo = await crearTicket(app, ana, { titulo: 'Error de acceso' })
  const porDescripcion = await crearTicket(app, ana, {
    titulo: 'Otro tema',
    descripcion: 'Falla el ACCESO remoto',
  })
  const porComentario = await crearTicket(app, ana, { titulo: 'Tercero', descripcion: 'Detalle' })
  await crearComentario(app, ana, porComentario.id, { texto: 'Se cayó el acceso' })

  const r = await app.request('/buscar?q=AcCeSo', { headers: ana })
  expect(r.status).toBe(200)
  const cuerpo = (await r.json()) as { datos: { id: number }[]; total: number }
  expect(cuerpo.total).toBe(3)
  expect(cuerpo.datos.map((t) => t.id)).toEqual([porComentario.id, porDescripcion.id, porTitulo.id])
  const conFormato = (await (
    await app.request('/buscar?q=acceso&pagina=1&porPagina=2', { headers: ana })
  ).json()) as { pagina: number; porPagina: number; total: number }
  expect(conFormato).toMatchObject({ total: 3, pagina: 1, porPagina: 2 })
})

test('buscar exige al menos tres caracteres', async () => {
  const app = crearApp()
  const ana = await entrar(app, 'ana@demo.test')
  for (const q of ['ab', '', '  a ']) {
    const r = await app.request(`/buscar?q=${encodeURIComponent(q)}`, { headers: ana })
    expect(r.status).toBe(400)
  }
  const sinQ = await app.request('/buscar', { headers: ana })
  expect(sinQ.status).toBe(400)
})

test('buscar respeta lo que cada rol puede ver y las notas internas', async () => {
  const { app, admin, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const leo = await entrar(app, 'leo@demo.test')
  const deAna = await crearTicket(app, ana, { titulo: 'Clave secreta de Ana' })
  const deLeo = await crearTicket(app, leo, { titulo: 'Clave secreta de Leo' })
  const conNota = await crearTicket(app, leo, { titulo: 'Cotización', descripcion: 'Normal' })
  await crearComentario(app, headersAgente, conNota.id, {
    texto: 'Clave secreta interna',
    interno: true,
  })

  const comoAna = (await (await app.request('/buscar?q=secreta', { headers: ana })).json()) as {
    datos: { id: number }[]
  }
  expect(comoAna.datos.map((t) => t.id)).toEqual([deAna.id])
  const comoLeo = (await (await app.request('/buscar?q=secreta', { headers: leo })).json()) as {
    datos: { id: number }[]
  }
  expect(comoLeo.datos.map((t) => t.id)).toEqual([deLeo.id])
  const comoAgente = (await (
    await app.request('/buscar?q=secreta', { headers: headersAgente })
  ).json()) as { datos: { id: number }[] }
  expect(comoAgente.datos.map((t) => t.id)).toEqual([conNota.id, deLeo.id, deAna.id])
  const comoAdmin = (await (await app.request('/buscar?q=secreta', { headers: admin })).json()) as {
    datos: { id: number }[]
  }
  expect(comoAdmin.datos.map((t) => t.id)).toEqual([conNota.id, deLeo.id, deAna.id])
})
