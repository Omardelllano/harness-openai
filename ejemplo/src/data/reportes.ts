import type { Base } from './db.ts'

export interface TicketSlaRow {
  id: number
  titulo: string
  prioridad: string
  estado: string
  creado_en: string
  vence_en: string
  resuelto_en: string | null
}

export interface FiltroReporteSla {
  empresaId: number
  desde: string
  hasta: string
}

export function listarTicketsSla(db: Base, filtro: FiltroReporteSla): TicketSlaRow[] {
  const filas = db
    .prepare(
      `SELECT t.id, t.titulo, t.prioridad, t.estado, t.creado_en, t.vence_en,
         (SELECT MIN(h.creado_en)
          FROM historial_tickets h
          WHERE h.ticket_id = t.id
            AND h.campo = 'estado'
            AND h.despues IN ('resuelto', 'cerrado')) AS resuelto_en
       FROM tickets t
       WHERE t.empresa_id = ? AND t.creado_en >= ? AND t.creado_en < ?
       ORDER BY t.creado_en DESC, t.id DESC`,
    )
    .all(filtro.empresaId, filtro.desde, filtro.hasta) as Record<string, unknown>[]
  return filas.map(aTicketSla)
}

function aTicketSla(fila: Record<string, unknown>): TicketSlaRow {
  return {
    id: Number(fila.id),
    titulo: String(fila.titulo),
    prioridad: String(fila.prioridad),
    estado: String(fila.estado),
    creado_en: String(fila.creado_en),
    vence_en: String(fila.vence_en),
    resuelto_en: fila.resuelto_en === null ? null : String(fila.resuelto_en),
  }
}
