import { createHash, randomBytes } from 'node:crypto'

import type { Base } from '../data/db.ts'
import { usuarioPorId } from '../data/usuarios.ts'
import {
  borrarSesionPorTokenHash,
  crearSesion as crearSesionEnBase,
  sesionPorTokenHash,
} from '../data/sesiones.ts'
import { aUsuarioPublico, type UsuarioPublico } from './usuarios.ts'

export const HORAS_SESION = 8
const MS_POR_HORA = 60 * 60 * 1000

export function crearSesion(db: Base, usuarioId: number, ahora: Date): string {
  const token = randomBytes(32).toString('hex')
  const expiraEn = new Date(ahora.getTime() + HORAS_SESION * MS_POR_HORA).toISOString()
  crearSesionEnBase(db, usuarioId, hashToken(token), expiraEn)
  return token
}

export function usuarioPorToken(db: Base, token: string, ahora: Date): UsuarioPublico | null {
  const hash = hashToken(token)
  const sesion = sesionPorTokenHash(db, hash)
  if (!sesion) return null
  if (Date.parse(sesion.expira_en) <= ahora.getTime()) {
    borrarSesionPorTokenHash(db, hash)
    return null
  }
  const usuario = usuarioPorId(db, sesion.usuario_id)
  if (!usuario) return null
  return aUsuarioPublico(usuario)
}

export function cerrarSesion(db: Base, token: string): void {
  borrarSesionPorTokenHash(db, hashToken(token))
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
