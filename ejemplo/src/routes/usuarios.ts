import { Hono } from 'hono'
import { z } from 'zod'

import { crearUsuario, PASSWORD_MINIMO } from '../services/usuarios.ts'
import { leerCuerpo } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'

export const esquemaCuenta = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(PASSWORD_MINIMO).max(200),
  nombre: z.string().trim().min(1).max(100),
})

const esquemaNuevoUsuario = esquemaCuenta.extend({
  rol: z.enum(['cliente', 'agente', 'admin']),
})

type Base = Parameters<typeof crearUsuario>[0]

export function rutasUsuarios(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)
  app.post('/', conSesion, async (c) => {
    const datos = await leerCuerpo(esquemaNuevoUsuario, c.req)
    return c.json(crearUsuario(db, c.get('usuario'), datos), 201)
  })
  return app
}
