import { Hono } from 'hono'
import { z } from 'zod'

import { reporteSlaCsv, resumenSla } from '../services/reportes.ts'
import { leer } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'

const esquemaFiltros = z
  .object({
    desde: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(esFechaValida),
    hasta: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(esFechaValida),
  })
  .refine((filtros) => filtros.desde <= filtros.hasta)

type Base = Parameters<typeof resumenSla>[0]

export function rutasReportes(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)

  app.get('/sla', conSesion, (c) => {
    const filtros = leer(esquemaFiltros, c.req.query())
    return c.json(resumenSla(db, c.get('usuario'), filtros, ahora()))
  })

  app.get('/sla.csv', conSesion, (c) => {
    const filtros = leer(esquemaFiltros, c.req.query())
    const csv = reporteSlaCsv(db, c.get('usuario'), filtros, ahora())
    return c.text(csv, 200, {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': 'attachment; filename="reporte-sla.csv"',
    })
  })

  return app
}

function esFechaValida(fecha: string): boolean {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  if (anio === undefined || mes === undefined || dia === undefined) return false
  const date = new Date(Date.UTC(anio, mes - 1, dia))
  return (
    date.getUTCFullYear() === anio &&
    date.getUTCMonth() === mes - 1 &&
    date.getUTCDate() === dia
  )
}
