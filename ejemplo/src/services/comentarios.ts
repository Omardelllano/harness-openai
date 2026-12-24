import type { Base } from '../data/db.ts'
import {
  insertarComentario,
  listarComentarios as listarComentariosEnBase,
  type ComentarioRow,
} from '../data/comentarios.ts'
import { ErrorApp } from '../shared/errores.ts'
import { obtenerTicket } from './tickets.ts'
import type { UsuarioPublico } from './usuarios.ts'

export interface Comentario {
  id: number
  texto: string
  interno: boolean
  autorId: number
  creadoEn: string
}

export interface DatosComentarioNuevo {
  texto: string
  interno: boolean
}

export interface FiltrosListaComentarios {
  pagina: number
  porPagina: number
}

export interface ListaComentarios {
  datos: Comentario[]
  total: number
  pagina: number
  porPagina: number
}

export function crearComentario(
  db: Base,
  actor: UsuarioPublico,
  ticketId: number,
  datos: DatosComentarioNuevo,
  ahora: Date,
): Comentario {
  obtenerTicket(db, actor, ticketId, ahora)
  if (datos.interno && actor.rol === 'cliente') {
    throw new ErrorApp(403, 'prohibido', 'Solo soporte puede crear notas internas.')
  }
  const fila = insertarComentario(db, {
    ticketId,
    texto: datos.texto,
    interno: datos.interno,
    autorId: actor.id,
    creadoEn: ahora.toISOString(),
  })
  return aComentario(fila)
}

export function listarComentarios(
  db: Base,
  actor: UsuarioPublico,
  ticketId: number,
  filtros: FiltrosListaComentarios,
  ahora: Date,
): ListaComentarios {
  obtenerTicket(db, actor, ticketId, ahora)
  const { filas, total } = listarComentariosEnBase(db, {
    ticketId,
    incluirInternos: actor.rol !== 'cliente',
    limite: filtros.porPagina,
    desplazamiento: (filtros.pagina - 1) * filtros.porPagina,
  })
  return {
    datos: filas.map(aComentario),
    total,
    pagina: filtros.pagina,
    porPagina: filtros.porPagina,
  }
}

function aComentario(fila: ComentarioRow): Comentario {
  return {
    id: fila.id,
    texto: fila.texto,
    interno: fila.interno === 1,
    autorId: fila.autor_id,
    creadoEn: fila.creado_en,
  }
}
