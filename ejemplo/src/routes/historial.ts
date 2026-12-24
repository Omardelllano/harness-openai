import { Hono } from 'hono'

import { obtenerHistorial } from '../services/historial.ts'
import { leerId } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'

type Base = Parameters<typeof obtenerHistorial>[0]

export function rutasHistorial(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)

  app.get('/:id/historial', conSesion, (c) => {
    const ticketId = leerId(c.req.param('id'))
    return c.json(obtenerHistorial(db, c.get('usuario'), ticketId, ahora()))
  })

  return app
}
