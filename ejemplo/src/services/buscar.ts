import type { Base } from '../data/db.ts'
import { buscarTickets as buscarTicketsEnBase } from '../data/buscar.ts'
import { aTicket, type ListaTickets } from './tickets.ts'
import type { UsuarioPublico } from './usuarios.ts'

export const LARGO_MINIMO_BUSQUEDA = 3

export interface FiltrosBusqueda {
  q: string
  pagina: number
  porPagina: number
}

export function buscarTickets(
  db: Base,
  actor: UsuarioPublico,
  filtros: FiltrosBusqueda,
  ahora: Date,
): ListaTickets {
  if (actor.empresaId === null) {
    return { datos: [], total: 0, pagina: filtros.pagina, porPagina: filtros.porPagina }
  }
  const { filas, total } = buscarTicketsEnBase(db, {
    texto: filtros.q,
    empresaId: actor.empresaId,
    clienteId: actor.rol === 'cliente' ? actor.id : null,
    incluirInternos: actor.rol !== 'cliente',
    limite: filtros.porPagina,
    desplazamiento: (filtros.pagina - 1) * filtros.porPagina,
  })
  return {
    datos: filas.map((fila) => aTicket(fila, ahora)),
    total,
    pagina: filtros.pagina,
    porPagina: filtros.porPagina,
  }
}
