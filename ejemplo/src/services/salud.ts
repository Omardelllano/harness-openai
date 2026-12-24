import { baseResponde, type Base } from '../data/db.ts'

export function estadoSalud(db: Base) {
  return { estado: baseResponde(db) ? 'ok' : 'falla' }
}
