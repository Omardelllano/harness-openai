import type { Base } from './db.ts'

export interface ComentarioRow {
  id: number
  ticket_id: number
  texto: string
  interno: number
  autor_id: number
  creado_en: string
}

export interface DatosComentarioNuevo {
  ticketId: number
  texto: string
  interno: boolean
  autorId: number
  creadoEn: string
}

export interface FiltroComentarios {
  ticketId: number
  incluirInternos: boolean
  limite: number
  desplazamiento: number
}

export interface ListaComentarios {
  filas: ComentarioRow[]
  total: number
}

const COLUMNAS = 'id, ticket_id, texto, interno, autor_id, creado_en'

export function insertarComentario(db: Base, datos: DatosComentarioNuevo): ComentarioRow {
  const resultado = db
    .prepare(
      `INSERT INTO comentarios (ticket_id, texto, interno, autor_id, creado_en)
       VALUES (?, ?, ?, ?, ?)`,
    )
    .run(datos.ticketId, datos.texto, datos.interno ? 1 : 0, datos.autorId, datos.creadoEn)
  const fila = db
    .prepare(`SELECT ${COLUMNAS} FROM comentarios WHERE id = ?`)
    .get(Number(resultado.lastInsertRowid)) as Record<string, unknown> | undefined
  const comentario = aComentario(fila)
  if (!comentario) throw new Error('No se pudo leer el comentario recién creado')
  return comentario
}

export function listarComentarios(db: Base, filtro: FiltroComentarios): ListaComentarios {
  const { donde, parametros } = construirFiltro(filtro)
  const conteo = db
    .prepare(`SELECT COUNT(*) AS total FROM comentarios ${donde}`)
    .get(...parametros) as Record<string, unknown>
  const filas = db
    .prepare(
      `SELECT ${COLUMNAS} FROM comentarios ${donde}
       ORDER BY creado_en ASC, id ASC
       LIMIT ? OFFSET ?`,
    )
    .all(...parametros, filtro.limite, filtro.desplazamiento) as Record<string, unknown>[]
  return {
    filas: filas
      .map((fila) => aComentario(fila))
      .filter((comentario): comentario is ComentarioRow => comentario !== null),
    total: Number(conteo.total),
  }
}

function construirFiltro(filtro: FiltroComentarios): {
  donde: string
  parametros: number[]
} {
  const condiciones = ['ticket_id = ?']
  const parametros = [filtro.ticketId]
  if (!filtro.incluirInternos) {
    condiciones.push('interno = 0')
  }
  return { donde: `WHERE ${condiciones.join(' AND ')}`, parametros }
}

function aComentario(fila: Record<string, unknown> | undefined): ComentarioRow | null {
  if (!fila) return null
  return {
    id: Number(fila.id),
    ticket_id: Number(fila.ticket_id),
    texto: String(fila.texto),
    interno: Number(fila.interno),
    autor_id: Number(fila.autor_id),
    creado_en: String(fila.creado_en),
  }
}
