import { Hono } from 'hono'
import { estadoSalud } from '../services/salud.ts'

type Contexto = Parameters<typeof estadoSalud>[0]

export function rutasSalud(contexto: Contexto) {
  return new Hono().get('/', (c) => c.json(estadoSalud(contexto)))
}
