import { Hono } from 'hono'
import { z } from 'zod'

import { buscarTickets, LARGO_MINIMO_BUSQUEDA } from '../services/buscar.ts'
import { esquemaPaginacion } from '../shared/paginacion.ts'
import { leer } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'

const esquemaBusqueda = esquemaPaginacion.extend({
  q: z.string().trim().min(LARGO_MINIMO_BUSQUEDA).max(200),
})

type Base = Parameters<typeof buscarTickets>[0]

export function rutasBuscar(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)

  app.get('/', conSesion, (c) => {
    const filtros = leer(esquemaBusqueda, c.req.query())
    return c.json(buscarTickets(db, c.get('usuario'), filtros, ahora()))
  })

  return app
}
