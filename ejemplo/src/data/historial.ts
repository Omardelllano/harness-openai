import type { Base } from './db.ts'

export interface HistorialRow {
  id: number
  ticket_id: number
  campo: string
  antes: string | null
  despues: string | null
  usuario_id: number
  creado_en: string
}

export interface DatosHistorial {
  campo: string
  antes: string | null
  despues: string | null
  usuarioId: number
  creadoEn: string
}

export interface DatosHistorialNuevo extends DatosHistorial {
  ticketId: number
}

const COLUMNAS = 'id, ticket_id, campo, antes, despues, usuario_id, creado_en'

export function insertarHistorial(db: Base, datos: DatosHistorialNuevo): void {
  db.prepare(
    `INSERT INTO historial_tickets (ticket_id, campo, antes, despues, usuario_id, creado_en)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(
    datos.ticketId,
    datos.campo,
    datos.antes,
    datos.despues,
    datos.usuarioId,
    datos.creadoEn,
  )
}

export function listarHistorial(db: Base, ticketId: number): HistorialRow[] {
  const filas = db
    .prepare(
      `SELECT ${COLUMNAS} FROM historial_tickets
       WHERE ticket_id = ?
       ORDER BY creado_en ASC, id ASC`,
    )
    .all(ticketId) as Record<string, unknown>[]
  return filas
    .map((fila) => aHistorial(fila))
    .filter((fila): fila is HistorialRow => fila !== null)
}

function aHistorial(fila: Record<string, unknown> | undefined): HistorialRow | null {
  if (!fila) return null
  return {
    id: Number(fila.id),
    ticket_id: Number(fila.ticket_id),
    campo: String(fila.campo),
    antes: fila.antes === null ? null : String(fila.antes),
    despues: fila.despues === null ? null : String(fila.despues),
    usuario_id: Number(fila.usuario_id),
    creado_en: String(fila.creado_en),
  }
}
