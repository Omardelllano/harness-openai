import { Hono } from 'hono'
import { z } from 'zod'

import { iniciarSesion } from '../services/auth.ts'
import { cerrarSesion } from '../services/sesiones.ts'
import { registrarCliente } from '../services/usuarios.ts'
import { leerCuerpo } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'
import { esquemaCuenta } from './usuarios.ts'

const esquemaLogin = z.object({
  email: z.string().trim().email().max(200),
  password: z.string().min(1).max(200),
})

const esquemaRegistro = esquemaCuenta.extend({
  empresaId: z.number().int().positive(),
})

type Base = Parameters<typeof registrarCliente>[0]

export function rutasAuth(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)

  app.post('/registro', async (c) => {
    const datos = await leerCuerpo(esquemaRegistro, c.req)
    return c.json(registrarCliente(db, datos), 201)
  })

  app.post('/login', async (c) => {
    const datos = await leerCuerpo(esquemaLogin, c.req)
    return c.json(iniciarSesion(db, datos, ahora()))
  })

  app.get('/yo', conSesion, (c) => c.json(c.get('usuario')))

  app.post('/salir', conSesion, (c) => {
    cerrarSesion(db, c.get('token'))
    return c.body(null, 204)
  })

  return app
}
