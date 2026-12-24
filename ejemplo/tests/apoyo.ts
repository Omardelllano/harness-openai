import { crearApp } from '../src/app.ts'

export const PASSWORD = 'clave-segura-10'
export const EMPRESA_PRINCIPAL = 1

export type App = ReturnType<typeof crearApp>

const empresaPorDefecto = new WeakMap<App, number>()

export function usarEmpresa(app: App, empresaId: number): void {
  empresaPorDefecto.set(app, empresaId)
}

export async function entrar(
  app: App,
  email: string,
  password = PASSWORD,
  empresaId = empresaPorDefecto.get(app) ?? EMPRESA_PRINCIPAL,
): Promise<{ Authorization: string }> {
  let r = await iniciar(app, email, password)
  if (r.status === 401) {
    const registro = await app.request('/auth/registro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, nombre: 'Usuario', empresaId }),
    })
    if (!registro.ok) throw new Error(`No se pudo registrar ${email}: ${registro.status}`)
    r = await iniciar(app, email, password)
  }
  if (!r.ok) throw new Error(`No se pudo iniciar sesión con ${email}: ${r.status}`)
  const { token } = (await r.json()) as { token: string }
  return { Authorization: `Bearer ${token}` }
}

export async function crearEmpresa(
  app: App,
  superadmin: Record<string, string>,
  datos: { nombre: string; admin: { email: string; nombre?: string; password?: string } },
): Promise<{ id: number; nombre: string; adminId: number; adminHeaders: { Authorization: string } }> {
  const admin = {
    email: datos.admin.email,
    nombre: datos.admin.nombre ?? 'Admin Empresa',
    password: datos.admin.password ?? PASSWORD,
  }
  const r = await app.request('/empresas', {
    method: 'POST',
    headers: { ...superadmin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ nombre: datos.nombre, admin }),
  })
  if (r.status !== 201) throw new Error(`No se pudo crear la empresa: ${r.status}`)
  const empresa = (await r.json()) as { id: number; nombre: string; adminId: number }
  const adminHeaders = await entrar(app, admin.email, admin.password, empresa.id)
  return { ...empresa, adminHeaders }
}

export async function crearUsuario(
  app: App,
  admin: Record<string, string>,
  datos: { email: string; nombre: string; rol: 'cliente' | 'agente' | 'admin' },
): Promise<{ id: number }> {
  const r = await app.request('/usuarios', {
    method: 'POST',
    headers: { ...admin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...datos, password: PASSWORD }),
  })
  if (r.status !== 201) throw new Error(`No se pudo crear el usuario: ${r.status}`)
  return (await r.json()) as { id: number }
}

export async function crearTicket(
  app: App,
  headers: Record<string, string>,
  datos: { titulo?: string; descripcion?: string; prioridad?: string } = {},
) {
  const r = await app.request('/tickets', {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      titulo: datos.titulo ?? 'No entra al sistema',
      descripcion: datos.descripcion ?? 'Aparece un error al iniciar sesión.',
      prioridad: datos.prioridad ?? 'media',
    }),
  })
  if (r.status !== 201) throw new Error(`No se pudo crear el ticket: ${r.status}`)
  return (await r.json()) as {
    id: number
    titulo: string
    descripcion: string
    prioridad: string
    estado: string
    clienteId: number
    agenteId: number | null
    creadoEn: string
    venceEn: string
    vencido: boolean
  }
}

export async function crearComentario(
  app: App,
  headers: Record<string, string>,
  ticketId: number,
  datos: { texto?: string; interno?: boolean } = {},
) {
  const r = await app.request(`/tickets/${ticketId}/comentarios`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      texto: datos.texto ?? 'Un comentario',
      interno: datos.interno ?? false,
    }),
  })
  if (r.status !== 201) throw new Error(`No se pudo crear el comentario: ${r.status}`)
  return (await r.json()) as {
    id: number
    texto: string
    interno: boolean
    autorId: number
    creadoEn: string
  }
}

export async function appConAgente(ahora?: () => Date) {
  const adminInicial = { email: 'admin@demo.test', password: 'clave-admin-10', nombre: 'Admin' }
  const app = crearApp({ adminInicial, ahora })
  const superadmin = await entrar(app, adminInicial.email, adminInicial.password)
  const empresa = await crearEmpresa(app, superadmin, {
    nombre: 'Empresa Demo',
    admin: { email: 'admin@empresa.test' },
  })
  usarEmpresa(app, empresa.id)
  const admin = empresa.adminHeaders
  const agente = await crearUsuario(app, admin, {
    email: 'agente@demo.test',
    nombre: 'Agente',
    rol: 'agente',
  })
  const headersAgente = await entrar(app, 'agente@demo.test')
  return {
    app,
    admin,
    agente,
    headersAgente,
    adminInicial,
    superadmin,
    empresaId: empresa.id,
  }
}

function iniciar(app: App, email: string, password: string) {
  return app.request('/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
}
