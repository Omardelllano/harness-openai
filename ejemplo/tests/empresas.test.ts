import { expect, test } from 'vitest'

import { crearApp } from '../src/app.ts'
import {
  appConAgente,
  crearEmpresa,
  crearTicket,
  crearUsuario,
  entrar,
  PASSWORD,
} from './apoyo.ts'

const ADMIN = { email: 'admin@demo.test', password: 'clave-admin-10', nombre: 'Admin' }

async function conSuperadmin() {
  const app = crearApp({ adminInicial: ADMIN })
  const superadmin = await entrar(app, ADMIN.email, ADMIN.password)
  return { app, superadmin }
}

test('el superadmin crea una empresa con su admin', async () => {
  const { app, superadmin } = await conSuperadmin()
  const r = await app.request('/empresas', {
    method: 'POST',
    headers: { ...superadmin, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Acme',
      admin: { email: 'admin@acme.test', password: 'clave-acme-10', nombre: 'Admin Acme' },
    }),
  })
  expect(r.status).toBe(201)
  expect(await r.json()).toEqual({ id: 2, nombre: 'Acme', adminId: 2 })

  const yoSuperadmin = await app.request('/auth/yo', { headers: superadmin })
  expect(await yoSuperadmin.json()).toMatchObject({ rol: 'superadmin', empresaId: null })
  const admin = await entrar(app, 'admin@acme.test', 'clave-acme-10')
  const yoAdmin = await app.request('/auth/yo', { headers: admin })
  expect(await yoAdmin.json()).toMatchObject({ rol: 'admin', empresaId: 2 })
})

test('solo el superadmin puede crear empresas', async () => {
  const { app, admin, headersAgente } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test')
  const cuerpo = JSON.stringify({
    nombre: 'Otra',
    admin: { email: 'otro@demo.test', password: 'clave-otra-10', nombre: 'Otro' },
  })
  expect((await app.request('/empresas', { method: 'POST' })).status).toBe(401)
  for (const headers of [admin, headersAgente, ana]) {
    const r = await app.request('/empresas', {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: cuerpo,
    })
    expect(r.status).toBe(403)
  }
})

test('el superadmin no ve tickets', async () => {
  const { app, superadmin, empresaId } = await appConAgente()
  const ana = await entrar(app, 'ana@demo.test', PASSWORD, empresaId)
  const { id } = await crearTicket(app, ana, { titulo: 'Clave del cliente' })

  const lista = await app.request('/tickets', { headers: superadmin })
  expect(await lista.json()).toEqual({ datos: [], total: 0, pagina: 1, porPagina: 20 })
  expect((await app.request(`/tickets/${id}`, { headers: superadmin })).status).toBe(404)
  const buscar = await app.request('/buscar?q=Clave', { headers: superadmin })
  expect(await buscar.json()).toEqual({ datos: [], total: 0, pagina: 1, porPagina: 20 })
})

test('cada empresa solo ve y modifica sus propios datos', async () => {
  const { app, superadmin } = await conSuperadmin()
  const empresaA = await crearEmpresa(app, superadmin, {
    nombre: 'A',
    admin: { email: 'admin@a.test' },
  })
  const empresaB = await crearEmpresa(app, superadmin, {
    nombre: 'B',
    admin: { email: 'admin@b.test' },
  })
  const ana = await entrar(app, 'ana@a.test', PASSWORD, empresaA.id)
  const leo = await entrar(app, 'leo@b.test', PASSWORD, empresaB.id)
  const ticketA = await crearTicket(app, ana, { titulo: 'Clave de A' })
  const ticketB = await crearTicket(app, leo, { titulo: 'Clave de B' })
  const agenteA = await crearUsuario(app, empresaA.adminHeaders, {
    email: 'agente@a.test',
    nombre: 'Agente A',
    rol: 'agente',
  })
  const headersAgenteA = await entrar(app, 'agente@a.test', PASSWORD, empresaA.id)

  const lista = await app.request('/tickets', { headers: headersAgenteA })
  expect(await lista.json()).toMatchObject({
    datos: [{ id: ticketA.id }],
    total: 1,
  })
  expect((await app.request(`/tickets/${ticketB.id}`, { headers: empresaA.adminHeaders })).status).toBe(404)
  expect(
    (
      await app.request(`/tickets/${ticketB.id}`, {
        method: 'PATCH',
        headers: { ...headersAgenteA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ estado: 'en_proceso' }),
      })
    ).status,
  ).toBe(404)
  expect(
    (
      await app.request(`/tickets/${ticketB.id}/comentarios`, {
        method: 'POST',
        headers: { ...headersAgenteA, 'Content-Type': 'application/json' },
        body: JSON.stringify({ texto: 'Ajeno' }),
      })
    ).status,
  ).toBe(404)
  expect(
    (await app.request(`/tickets/${ticketB.id}/historial`, { headers: headersAgenteA })).status,
  ).toBe(404)

  const buscar = await app.request('/buscar?q=Clave', { headers: headersAgenteA })
  const resultado = (await buscar.json()) as { datos: { id: number }[]; total: number }
  expect(resultado.datos.map((ticket) => ticket.id)).toEqual([ticketA.id])
  expect(resultado.total).toBe(1)

  const asignarAjeno = await app.request(`/tickets/${ticketA.id}`, {
    method: 'PATCH',
    headers: { ...headersAgenteA, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agenteId: empresaB.adminId }),
  })
  expect(asignarAjeno.status).toBe(400)
  const asignarPropio = await app.request(`/tickets/${ticketA.id}`, {
    method: 'PATCH',
    headers: { ...headersAgenteA, 'Content-Type': 'application/json' },
    body: JSON.stringify({ agenteId: agenteA.id }),
  })
  expect(asignarPropio.status).toBe(200)
})
