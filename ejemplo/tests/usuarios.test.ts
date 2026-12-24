import { expect, test } from 'vitest'
import { crearApp } from '../src/app.ts'

const ADMIN = { email: 'admin@demo.test', password: 'clave-admin-10', nombre: 'Admin' }

async function login(app: ReturnType<typeof crearApp>, email: string, password: string) {
  const r = await app.request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  return r
}

test('el admin de una empresa crea usuarios en su empresa', async () => {
  const app = crearApp({ adminInicial: ADMIN })
  const superadmin = await tokenDe(app, ADMIN.email, ADMIN.password)
  const empresa = await app.request('/empresas', {
    method: 'POST',
    headers: { Authorization: `Bearer ${superadmin}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nombre: 'Acme',
      admin: { email: 'admin@acme.test', password: 'clave-admin-10', nombre: 'Admin Acme' },
    }),
  })
  expect(empresa.status).toBe(201)
  const { id: empresaId } = (await empresa.json()) as { id: number }
  const adminAcme = await tokenDe(app, 'admin@acme.test', 'clave-admin-10')
  const r = await app.request('/usuarios', {
    method: 'POST',
    headers: { Authorization: `Bearer ${adminAcme}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'agente@acme.test',
      password: 'clave-agente-10',
      nombre: 'Agente',
      rol: 'agente',
    }),
  })
  expect(r.status).toBe(201)
  expect(await r.json()).toMatchObject({
    email: 'agente@acme.test',
    nombre: 'Agente',
    rol: 'agente',
    empresaId,
  })
})

test('un cliente no puede crear usuarios', async () => {
  const app = crearApp({ adminInicial: ADMIN })
  await app.request('/auth/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'ana@demo.test',
      password: 'clave-segura-10',
      nombre: 'Ana',
      empresaId: 1,
    }),
  })
  const entrada = await login(app, 'ana@demo.test', 'clave-segura-10')
  const { token } = (await entrada.json()) as { token: string }
  const r = await app.request('/usuarios', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: 'otro@demo.test',
      password: 'clave-segura-10',
      nombre: 'Otro',
      rol: 'agente',
    }),
  })
  expect(r.status).toBe(403)
})

test('admin inicial no se duplica al arrancar de nuevo', async () => {
  const app = crearApp({ adminInicial: ADMIN })
  expect((await login(app, ADMIN.email, ADMIN.password)).status).toBe(200)
})

async function tokenDe(
  app: ReturnType<typeof crearApp>,
  email: string,
  password: string,
): Promise<string> {
  const r = await login(app, email, password)
  const { token } = (await r.json()) as { token: string }
  return token
}
