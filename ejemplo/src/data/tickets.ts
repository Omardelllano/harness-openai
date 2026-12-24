import { enTransaccion, type Base } from './db.ts'
import { insertarHistorial, type DatosHistorial } from './historial.ts'

export interface TicketRow {
  id: number
  titulo: string
  descripcion: string
  prioridad: string
  estado: string
  cliente_id: number
  agente_id: number | null
  creado_en: string
  vence_en: string
  empresa_id: number
}

export interface DatosTicketNuevo {
  titulo: string
  descripcion: string
  prioridad: string
  clienteId: number
  creadoEn: string
  venceEn: string
  empresaId: number
}

export interface FiltroTickets {
  empresaId: number
  clienteId: number | null
  estado: string | null
  prioridad: string | null
  vencido: boolean | null
  ahora: string
  limite: number
  desplazamiento: number
}

export interface ListaTickets {
  filas: TicketRow[]
  total: number
}

export const COLUMNAS_TICKETS = `id, titulo, descripcion, prioridad, estado,
  cliente_id, agente_id, creado_en, vence_en, empresa_id`

export function insertarTicket(
  db: Base,
  datos: DatosTicketNuevo,
  historial: DatosHistorial,
): TicketRow {
  return enTransaccion(db, () => {
    const resultado = db
      .prepare(
        `INSERT INTO tickets (titulo, descripcion, prioridad, estado, cliente_id, agente_id, creado_en, vence_en, empresa_id)
         VALUES (?, ?, ?, 'abierto', ?, NULL, ?, ?, ?)`,
      )
      .run(
        datos.titulo,
        datos.descripcion,
        datos.prioridad,
        datos.clienteId,
        datos.creadoEn,
        datos.venceEn,
        datos.empresaId,
      )
    const id = Number(resultado.lastInsertRowid)
    insertarHistorial(db, { ...historial, ticketId: id })
    const ticket = ticketPorId(db, id)
    if (!ticket) throw new Error('No se pudo leer el ticket recién creado')
    return ticket
  })
}

export function ticketPorId(db: Base, id: number): TicketRow | null {
  const fila = db
    .prepare(`SELECT ${COLUMNAS_TICKETS} FROM tickets WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined
  return aTicket(fila)
}

export function listarTickets(db: Base, filtro: FiltroTickets): ListaTickets {
  const { donde, parametros } = construirFiltro(filtro)
  const conteo = db
    .prepare(`SELECT COUNT(*) AS total FROM tickets ${donde}`)
    .get(...parametros) as Record<string, unknown>
  const filas = db
    .prepare(
      `SELECT ${COLUMNAS_TICKETS} FROM tickets ${donde}
       ORDER BY creado_en DESC, id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...parametros, filtro.limite, filtro.desplazamiento) as Record<string, unknown>[]
  return {
    filas: filas.map((fila) => aTicket(fila)).filter((ticket): ticket is TicketRow => ticket !== null),
    total: Number(conteo.total),
  }
}

export function actualizarTicket(
  db: Base,
  id: number,
  estado: string,
  agenteId: number | null,
  prioridad: string,
  venceEn: string,
  historial: DatosHistorial[],
): TicketRow {
  return enTransaccion(db, () => {
    db.prepare(
      'UPDATE tickets SET estado = ?, agente_id = ?, prioridad = ?, vence_en = ? WHERE id = ?',
    ).run(estado, agenteId, prioridad, venceEn, id)
    for (const cambio of historial) {
      insertarHistorial(db, { ...cambio, ticketId: id })
    }
    const ticket = ticketPorId(db, id)
    if (!ticket) throw new Error('No se pudo leer el ticket actualizado')
    return ticket
  })
}

function construirFiltro(filtro: FiltroTickets): {
  donde: string
  parametros: (string | number)[]
} {
  const condiciones: string[] = ['empresa_id = ?']
  const parametros: (string | number)[] = [filtro.empresaId]
  if (filtro.clienteId !== null) {
    condiciones.push('cliente_id = ?')
    parametros.push(filtro.clienteId)
  }
  if (filtro.estado !== null) {
    condiciones.push('estado = ?')
    parametros.push(filtro.estado)
  }
  if (filtro.prioridad !== null) {
    condiciones.push('prioridad = ?')
    parametros.push(filtro.prioridad)
  }
  if (filtro.vencido !== null) {
    const condicion = `(vence_en < ? AND estado NOT IN ('resuelto', 'cerrado'))`
    condiciones.push(filtro.vencido ? condicion : `NOT ${condicion}`)
    parametros.push(filtro.ahora)
  }
  const donde = condiciones.length ? `WHERE ${condiciones.join(' AND ')}` : ''
  return { donde, parametros }
}

export function aTicket(fila: Record<string, unknown> | undefined): TicketRow | null {
  if (!fila) return null
  return {
    id: Number(fila.id),
    titulo: String(fila.titulo),
    descripcion: String(fila.descripcion),
    prioridad: String(fila.prioridad),
    estado: String(fila.estado),
    cliente_id: Number(fila.cliente_id),
    agente_id: fila.agente_id === null ? null : Number(fila.agente_id),
    creado_en: String(fila.creado_en),
    vence_en: String(fila.vence_en),
    empresa_id: Number(fila.empresa_id),
  }
}
