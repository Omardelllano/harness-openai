import type { Base } from './db.ts'
import {
  aTicket,
  COLUMNAS_TICKETS,
  type ListaTickets,
  type TicketRow,
} from './tickets.ts'

export interface FiltroBusqueda {
  texto: string
  empresaId: number
  clienteId: number | null
  incluirInternos: boolean
  limite: number
  desplazamiento: number
}

export function buscarTickets(db: Base, filtro: FiltroBusqueda): ListaTickets {
  const { donde, parametros } = construirFiltro(filtro)
  const conteo = db
    .prepare(`SELECT COUNT(*) AS total FROM tickets t ${donde}`)
    .get(...parametros) as Record<string, unknown>
  const filas = db
    .prepare(
      `SELECT ${COLUMNAS_TICKETS} FROM tickets t ${donde}
       ORDER BY t.creado_en DESC, t.id DESC
       LIMIT ? OFFSET ?`,
    )
    .all(...parametros, filtro.limite, filtro.desplazamiento) as Record<string, unknown>[]
  return {
    filas: filas
      .map((fila) => aTicket(fila))
      .filter((ticket): ticket is TicketRow => ticket !== null),
    total: Number(conteo.total),
  }
}

function construirFiltro(filtro: FiltroBusqueda): {
  donde: string
  parametros: (string | number)[]
} {
  const condiciones: string[] = ['t.empresa_id = ?']
  const parametros: (string | number)[] = [filtro.empresaId]
  if (filtro.clienteId !== null) {
    condiciones.push('t.cliente_id = ?')
    parametros.push(filtro.clienteId)
  }
  const patron = patronBusqueda(filtro.texto)
  const visibilidad = filtro.incluirInternos ? '' : 'AND c.interno = 0'
  condiciones.push(`(
    t.titulo LIKE ? ESCAPE '\\'
    OR t.descripcion LIKE ? ESCAPE '\\'
    OR EXISTS (
      SELECT 1 FROM comentarios c
      WHERE c.ticket_id = t.id ${visibilidad}
        AND c.texto LIKE ? ESCAPE '\\'
    )
  )`)
  parametros.push(patron, patron, patron)
  return { donde: `WHERE ${condiciones.join(' AND ')}`, parametros }
}

function patronBusqueda(texto: string): string {
  const escapado = texto.replace(/[\\%_]/g, (caracter) => `\\${caracter}`)
  return `%${escapado}%`
}
