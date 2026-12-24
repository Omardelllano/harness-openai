import { Hono } from 'hono'
import { z } from 'zod'

import {
  actualizarHorarioEmpresa,
  crearEmpresa,
  obtenerHorarioEmpresa,
} from '../services/empresas.ts'
import { esZonaHorariaValida, minutosDelDia } from '../shared/horario.ts'
import { leerCuerpo } from '../shared/validacion.ts'
import { crearConSesion, type Entorno } from './sesion.ts'
import { esquemaCuenta } from './usuarios.ts'

const esquemaEmpresaNueva = z.object({
  nombre: z.string().trim().min(1).max(100),
  admin: esquemaCuenta,
})

const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)
const esquemaHorario = z
  .object({
    zona: z.string().trim().min(1).max(100).refine(esZonaHorariaValida),
    abre: esquemaHora,
    cierra: esquemaHora,
    dias: z
      .array(z.number().int().min(0).max(6))
      .min(1)
      .max(7)
      .refine((dias) => new Set(dias).size === dias.length),
  })
  .refine((horario) => minutosDelDia(horario.abre) < minutosDelDia(horario.cierra))

type Base = Parameters<typeof crearEmpresa>[0]

export function rutasEmpresas(db: Base, ahora: () => Date) {
  const app = new Hono<Entorno>()
  const conSesion = crearConSesion(db, ahora)
  app.post('/', conSesion, async (c) => {
    const datos = await leerCuerpo(esquemaEmpresaNueva, c.req)
    return c.json(crearEmpresa(db, c.get('usuario'), datos), 201)
  })
  app.get('/mia/horario', conSesion, (c) => {
    return c.json(obtenerHorarioEmpresa(db, c.get('usuario')))
  })
  app.put('/mia/horario', conSesion, async (c) => {
    const datos = await leerCuerpo(esquemaHorario, c.req)
    return c.json(actualizarHorarioEmpresa(db, c.get('usuario'), datos, ahora()))
  })
  return app
}
