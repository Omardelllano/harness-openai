import type { Base } from '../data/db.ts'
import { crearSesion } from './sesiones.ts'
import { autenticar } from './usuarios.ts'

export function iniciarSesion(
  db: Base,
  datos: { email: string; password: string },
  ahora: Date,
): { token: string } {
  const usuario = autenticar(db, datos, ahora)
  return { token: crearSesion(db, usuario.id, ahora) }
}
