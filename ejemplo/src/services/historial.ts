import type { Base } from '../data/db.ts'
import {
  listarHistorial as listarHistorialEnBase,
  type HistorialRow,
} from '../data/historial.ts'
import { ErrorApp } from '../shared/errores.ts'
import { obtenerTicket } from './tickets.ts'
import type { UsuarioPublico } from './usuarios.ts'

export interface RegistroHistorial {
  id: number
  campo: string
  antes: string | null
  despues: string | null
  usuarioId: number
  creadoEn: string
}

export interface HistorialTicket {
  datos: RegistroHistorial[]
}

export function obtenerHistorial(
  db: Base,
  actor: UsuarioPublico,
  ticketId: number,
  ahora: Date,
): HistorialTicket {
  obtenerTicket(db, actor, ticketId, ahora)
  if (actor.rol === 'cliente') {
    throw new ErrorApp(403, 'prohibido', 'No tienes permiso para ver el historial.')
  }
  return {
    datos: listarHistorialEnBase(db, ticketId).map(aRegistro),
  }
}

function aRegistro(fila: HistorialRow): RegistroHistorial {
  return {
    id: fila.id,
    campo: fila.campo,
    antes: fila.antes,
    despues: fila.despues,
    usuarioId: fila.usuario_id,
    creadoEn: fila.creado_en,
  }
}
