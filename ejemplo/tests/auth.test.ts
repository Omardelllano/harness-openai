import { expect, test } from 'vitest'
import { crearApp } from '../src/app.ts'

const PASSWORD = 'clave-segura-10'

async function registrar(app: ReturnType<typeof crearApp>, email = 'ana@demo.test') {
  return app.request('/auth/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: PASSWORD, nombre: 'Ana', empresaId: 1 }),
  })
}

async function login(app: ReturnType<typeof crearApp>, email = 'ana@demo.test', password = PASSWORD) {
  return app.request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
}

async function tokenDe(app: ReturnType<typeof crearApp>, email = 'ana@demo.test') {
  const r = await login(app, email)
  const { token } = (await r.json()) as { token: string }
  return token
}

test('registro crea un cliente y responde sin contraseña', async () => {
  const app = crearApp()
  const r = await registrar(app, 'Ana@Demo.Test')
  expect(r.status).toBe(201)
  const cuerpo = await r.json()
  expect(cuerpo).toEqual({
    id: 1,
    email: 'ana@demo.test',
    nombre: 'Ana',
    rol: 'cliente',
    empresaId: 1,
  })
  expect(JSON.stringify(cuerpo)).not.toContain(PASSWORD)
})

test('registro rechaza correo repetido sin distinguir mayúsculas', async () => {
  const app = crearApp()
  await registrar(app, 'ana@demo.test')
  const r = await registrar(app, 'ANA@DEMO.TEST')
  expect(r.status).toBe(409)
})

test('registro valida contraseña corta y datos inválidos', async () => {
  const app = crearApp()
  const corta = await app.request('/auth/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ana@demo.test', password: 'corta', nombre: 'Ana', empresaId: 1 }),
  })
  expect(corta.status).toBe(400)
  const sinNombre = await app.request('/auth/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ana@demo.test', password: PASSWORD, empresaId: 1 }),
  })
  expect(sinNombre.status).toBe(400)
  const sinEmpresa = await app.request('/auth/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ana@demo.test', password: PASSWORD, nombre: 'Ana' }),
  })
  expect(sinEmpresa.status).toBe(400)
  const empresaInexistente = await app.request('/auth/registro', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'ana@demo.test', password: PASSWORD, nombre: 'Ana', empresaId: 99 }),
  })
  expect(empresaInexistente.status).toBe(400)
})

test('login da el mismo 401 si falla correo o contraseña', async () => {
  const app = crearApp()
  await registrar(app)
  const malCorreo = await login(app, 'otro@demo.test')
  const malPassword = await login(app, 'ana@demo.test', 'otra-clave-larga')
  expect(malCorreo.status).toBe(401)
  expect(malPassword.status).toBe(401)
  expect(await malCorreo.json()).toEqual(await malPassword.json())
})

test('yo devuelve el usuario y salir invalida el token', async () => {
  const app = crearApp()
  await registrar(app)
  const token = await tokenDe(app)
  const encabezados = { Authorization: `Bearer ${token}` }
  const yo = await app.request('/auth/yo', { headers: encabezados })
  expect(yo.status).toBe(200)
  expect(await yo.json()).toEqual({
    id: 1,
    email: 'ana@demo.test',
    nombre: 'Ana',
    rol: 'cliente',
    empresaId: 1,
  })
  const salir = await app.request('/auth/salir', { method: 'POST', headers: encabezados })
  expect(salir.status).toBe(204)
  const despues = await app.request('/auth/yo', { headers: encabezados })
  expect(despues.status).toBe(401)
})

test('yo sin token responde 401', async () => {
  const app = crearApp()
  const r = await app.request('/auth/yo')
  expect(r.status).toBe(401)
})

test('la sesión dura 8 horas según el reloj de la app', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  await registrar(app)
  const token = await tokenDe(app)
  ahora = new Date('2026-03-02T22:59:59.000Z')
  const vigente = await app.request('/auth/yo', { headers: { Authorization: `Bearer ${token}` } })
  expect(vigente.status).toBe(200)
  ahora = new Date('2026-03-02T23:00:00.000Z')
  const vencida = await app.request('/auth/yo', { headers: { Authorization: `Bearer ${token}` } })
  expect(vencida.status).toBe(401)
})

test('tras 5 fallos seguidos la cuenta se bloquea 15 minutos', async () => {
  let ahora = new Date('2026-03-02T15:00:00.000Z')
  const app = crearApp({ ahora: () => ahora })
  await registrar(app)
  for (let i = 0; i < 5; i++) {
    const r = await login(app, 'ana@demo.test', 'clave-incorrecta')
    expect(r.status).toBe(401)
  }
  const bloqueado = await login(app)
  expect(bloqueado.status).toBe(429)
  ahora = new Date('2026-03-02T15:15:00.000Z')
  const despues = await login(app)
  expect(despues.status).toBe(200)
})
