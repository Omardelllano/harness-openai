import { Hono } from 'hono'
import { z } from 'zod'

import {
  crearComentario,
  listarComentarios,
} from '../services/comentarios.ts'
import { esquemaPaginacion } from '../shared/paginacion.ts'
import { leer, leerCuerpo, leerId } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'

const esquemaComentarioNuevo = z.object({
  texto: z.string().trim().min(1).max(2000),
  interno: z.boolean().optional().default(false),
})

type Base = Parameters<typeof crearComentario>[0]

export function rutasComentarios(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)

  app.post('/:id/comentarios', conSesion, async (c) => {
    const ticketId = leerId(c.req.param('id'))
    const datos = await leerCuerpo(esquemaComentarioNuevo, c.req)
    return c.json(crearComentario(db, c.get('usuario'), ticketId, datos, ahora()), 201)
  })

  app.get('/:id/comentarios', conSesion, (c) => {
    const ticketId = leerId(c.req.param('id'))
    const filtros = leer(esquemaPaginacion, c.req.query())
    return c.json(listarComentarios(db, c.get('usuario'), ticketId, filtros, ahora()))
  })

  return app
}
