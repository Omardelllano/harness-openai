import type { Base } from '../data/db.ts'
import {
  actualizarTicket as actualizarTicketEnBase,
  insertarTicket,
  listarTickets as listarTicketsEnBase,
  ticketPorId,
  type TicketRow,
} from '../data/tickets.ts'
import type { DatosHistorial } from '../data/historial.ts'
import { usuarioPorId } from '../data/usuarios.ts'
import { ErrorApp } from '../shared/errores.ts'
import { calcularVenceEn, esPrioridad, type Prioridad } from '../shared/sla.ts'
import { horarioLaboralDeEmpresa } from './empresas.ts'
import type { UsuarioPublico } from './usuarios.ts'

export { calcularVenceEn, HORAS_SLA, PRIORIDADES } from '../shared/sla.ts'
export type { Prioridad } from '../shared/sla.ts'

export const ESTADOS_TICKET = ['abierto', 'en_proceso', 'resuelto', 'cerrado'] as const
export type EstadoTicket = (typeof ESTADOS_TICKET)[number]

export interface Ticket {
  id: number
  titulo: string
  descripcion: string
  prioridad: Prioridad
  estado: EstadoTicket
  clienteId: number
  agenteId: number | null
  creadoEn: string
  venceEn: string
  vencido: boolean
}

export interface DatosTicketNuevo {
  titulo: string
  descripcion: string
  prioridad: Prioridad
}

export interface FiltrosLista {
  estado?: EstadoTicket
  prioridad?: Prioridad
  vencido?: boolean
  pagina: number
  porPagina: number
}

export interface CambiosTicket {
  estado?: EstadoTicket
  prioridad?: Prioridad
  agenteId?: number | null
}

export interface ListaTickets {
  datos: Ticket[]
  total: number
  pagina: number
  porPagina: number
}

export function crearTicket(
  db: Base,
  actor: UsuarioPublico,
  datos: DatosTicketNuevo,
  ahora: Date,
): Ticket {
  if (actor.rol !== 'cliente' || actor.empresaId === null) {
    throw new ErrorApp(403, 'prohibido', 'Solo un cliente puede crear tickets.')
  }
  const creadoEn = ahora.toISOString()
  const fila = insertarTicket(
    db,
    {
      titulo: datos.titulo,
      descripcion: datos.descripcion,
      prioridad: datos.prioridad,
      clienteId: actor.id,
      creadoEn,
      venceEn: calcularVenceEn(
        datos.prioridad,
        creadoEn,
        horarioLaboralDeEmpresa(db, actor.empresaId),
      ),
      empresaId: actor.empresaId,
    },
    {
      campo: 'creado',
      antes: null,
      despues: creadoEn,
      usuarioId: actor.id,
      creadoEn,
    },
  )
  return aTicket(fila, ahora)
}

export function obtenerTicket(
  db: Base,
  actor: UsuarioPublico,
  id: number,
  ahora: Date,
): Ticket {
  const fila = ticketPorId(db, id)
  if (!fila || !puedeVerTicket(actor, fila)) throw errorNoEncontrado()
  return aTicket(fila, ahora)
}

export function listarTickets(
  db: Base,
  actor: UsuarioPublico,
  filtros: FiltrosLista,
  ahora: Date,
): ListaTickets {
  if (actor.empresaId === null) {
    return { datos: [], total: 0, pagina: filtros.pagina, porPagina: filtros.porPagina }
  }
  const { filas, total } = listarTicketsEnBase(db, {
    empresaId: actor.empresaId,
    clienteId: actor.rol === 'cliente' ? actor.id : null,
    estado: filtros.estado ?? null,
    prioridad: filtros.prioridad ?? null,
    vencido: filtros.vencido ?? null,
    ahora: ahora.toISOString(),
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

export function actualizarTicket(
  db: Base,
  actor: UsuarioPublico,
  id: number,
  cambios: CambiosTicket,
  ahora: Date,
): Ticket {
  const fila = ticketPorId(db, id)
  if (!fila || !puedeVerTicket(actor, fila)) throw errorNoEncontrado()
  const ticket = aTicket(fila, ahora)
  if (!puedeEditarTicket(actor)) {
    throw new ErrorApp(403, 'prohibido', 'No tienes permiso para cambiar este ticket.')
  }
  if (ticket.estado === 'cerrado') {
    throw new ErrorApp(409, 'ticket_cerrado', 'Este ticket ya está cerrado.')
  }
  if (cambios.agenteId !== undefined && cambios.agenteId !== null) {
    validarAgenteAsignable(db, cambios.agenteId, fila.empresa_id)
  }
  const estado = cambios.estado ?? ticket.estado
  const agenteId = cambios.agenteId === undefined ? ticket.agenteId : cambios.agenteId
  const prioridad = cambios.prioridad ?? ticket.prioridad
  const venceEn = calcularVenceEn(
    prioridad,
    ticket.creadoEn,
    horarioLaboralDeEmpresa(db, fila.empresa_id),
  )
  const historial = armarHistorial(ticket, { estado, agenteId, prioridad, venceEn }, actor.id, ahora)
  return aTicket(
    actualizarTicketEnBase(db, id, estado, agenteId, prioridad, venceEn, historial),
    ahora,
  )
}

function armarHistorial(
  ticket: Ticket,
  despues: { estado: EstadoTicket; agenteId: number | null; prioridad: Prioridad; venceEn: string },
  usuarioId: number,
  ahora: Date,
): DatosHistorial[] {
  const cambios: { campo: string; antes: string | number | null; despues: string | number | null }[] = [
    { campo: 'estado', antes: ticket.estado, despues: despues.estado },
    { campo: 'prioridad', antes: ticket.prioridad, despues: despues.prioridad },
    { campo: 'agenteId', antes: ticket.agenteId, despues: despues.agenteId },
    { campo: 'venceEn', antes: ticket.venceEn, despues: despues.venceEn },
  ]
  const creadoEn = ahora.toISOString()
  return cambios
    .filter((cambio) => cambio.antes !== cambio.despues)
    .map((cambio) => ({
      campo: cambio.campo,
      antes: cambio.antes === null ? null : String(cambio.antes),
      despues: cambio.despues === null ? null : String(cambio.despues),
      usuarioId,
      creadoEn,
    }))
}

function puedeVerTicket(actor: UsuarioPublico, fila: TicketRow): boolean {
  if (actor.empresaId === null || fila.empresa_id !== actor.empresaId) return false
  if (actor.rol === 'agente' || actor.rol === 'admin') return true
  return actor.rol === 'cliente' && fila.cliente_id === actor.id
}

function puedeEditarTicket(actor: UsuarioPublico): boolean {
  return actor.rol === 'agente' || actor.rol === 'admin'
}

function validarAgenteAsignable(db: Base, agenteId: number, empresaId: number): void {
  const usuario = usuarioPorId(db, agenteId)
  if (
    !usuario ||
    (usuario.rol !== 'agente' && usuario.rol !== 'admin') ||
    usuario.empresa_id !== empresaId
  ) {
    throw new ErrorApp(400, 'agente_invalido', 'Solo puedes asignar a un agente o administrador.')
  }
}

export function aTicket(fila: TicketRow, ahora: Date): Ticket {
  const estado = estadoValido(fila.estado)
  return {
    id: fila.id,
    titulo: fila.titulo,
    descripcion: fila.descripcion,
    prioridad: prioridadValida(fila.prioridad),
    estado,
    clienteId: fila.cliente_id,
    agenteId: fila.agente_id,
    creadoEn: fila.creado_en,
    venceEn: fila.vence_en,
    vencido: estaVencido(fila.vence_en, estado, ahora),
  }
}

function estaVencido(venceEn: string, estado: EstadoTicket, ahora: Date): boolean {
  if (estado === 'resuelto' || estado === 'cerrado') return false
  return Date.parse(venceEn) < ahora.getTime()
}

function prioridadValida(valor: string): Prioridad {
  if (esPrioridad(valor)) return valor
  throw new Error('Prioridad inválida en la base')
}

function estadoValido(valor: string): EstadoTicket {
  if (
    valor === 'abierto' ||
    valor === 'en_proceso' ||
    valor === 'resuelto' ||
    valor === 'cerrado'
  ) {
    return valor
  }
  throw new Error('Estado inválido en la base')
}

function errorNoEncontrado(): ErrorApp {
  return new ErrorApp(404, 'ticket_no_encontrado', 'Ese ticket no existe.')
}
