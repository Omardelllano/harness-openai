import { Hono } from 'hono'
import { z } from 'zod'

import {
  actualizarTicket,
  crearTicket,
  ESTADOS_TICKET,
  listarTickets,
  obtenerTicket,
  PRIORIDADES,
} from '../services/tickets.ts'
import { esquemaPaginacion } from '../shared/paginacion.ts'
import { leer, leerCuerpo, leerId } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'

const esquemaTicketNuevo = z.object({
  titulo: z.string().trim().min(1).max(200),
  descripcion: z.string().trim().min(1).max(5000),
  prioridad: z.enum(PRIORIDADES),
})

const esquemaLista = esquemaPaginacion.extend({
  estado: z.enum(ESTADOS_TICKET).optional(),
  prioridad: z.enum(PRIORIDADES).optional(),
  vencido: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
})

const esquemaCambios = z.object({
  estado: z.enum(ESTADOS_TICKET).optional(),
  prioridad: z.enum(PRIORIDADES).optional(),
  agenteId: z.number().int().positive().nullable().optional(),
})

type Base = Parameters<typeof crearTicket>[0]

export function rutasTickets(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)

  app.post('/', conSesion, async (c) => {
    const datos = await leerCuerpo(esquemaTicketNuevo, c.req)
    return c.json(crearTicket(db, c.get('usuario'), datos, ahora()), 201)
  })

  app.get('/', conSesion, (c) => {
    const filtros = leer(esquemaLista, c.req.query())
    return c.json(listarTickets(db, c.get('usuario'), filtros, ahora()))
  })

  app.get('/:id', conSesion, (c) => {
    const id = leerId(c.req.param('id'))
    return c.json(obtenerTicket(db, c.get('usuario'), id, ahora()))
  })

  app.patch('/:id', conSesion, async (c) => {
    const id = leerId(c.req.param('id'))
    const cambios = await leerCuerpo(esquemaCambios, c.req)
    return c.json(actualizarTicket(db, c.get('usuario'), id, cambios, ahora()))
  })

  return app
}
