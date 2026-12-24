import type { Base } from '../data/db.ts'
import {
  listarTicketsSla,
  type FiltroReporteSla as FiltroDatosReporte,
  type TicketSlaRow,
} from '../data/reportes.ts'
import { armarCsv } from '../shared/csv.ts'
import { ErrorApp } from '../shared/errores.ts'
import { diaSiguienteEnZona, inicioDelDiaEnZona } from '../shared/horario.ts'
import { esPrioridad, PRIORIDADES, type Prioridad } from '../shared/sla.ts'
import { horarioLaboralDeEmpresa } from './empresas.ts'
import { ESTADOS_TICKET, type EstadoTicket } from './tickets.ts'
import type { UsuarioPublico } from './usuarios.ts'

export interface FiltrosReporteSla {
  desde: string
  hasta: string
}

export interface ConteoSla {
  total: number
  cumplidos: number
  vencidos: number
}

export interface ResumenSla extends ConteoSla {
  porcentaje: number | null
  porPrioridad: Record<Prioridad, ConteoSla>
}

export type ResultadoSla = 'cumplido' | 'vencido' | 'en_tiempo'

export interface TicketReporteSla {
  id: number
  titulo: string
  prioridad: Prioridad
  estado: EstadoTicket
  creadoEn: string
  venceEn: string
  resultado: ResultadoSla
}

const ENCABEZADOS_CSV = [
  'id',
  'titulo',
  'prioridad',
  'estado',
  'creadoEn',
  'venceEn',
  'resultado',
]

export function resumenSla(
  db: Base,
  actor: UsuarioPublico,
  filtros: FiltrosReporteSla,
  ahora: Date,
): ResumenSla {
  const tickets = ticketsReporteSla(db, actor, filtros, ahora)
  const porPrioridad = conteosVaciosPorPrioridad()
  let cumplidos = 0
  let vencidos = 0
  for (const ticket of tickets) {
    const conteo = porPrioridad[ticket.prioridad]
    conteo.total += 1
    if (ticket.resultado === 'cumplido') {
      cumplidos += 1
      conteo.cumplidos += 1
    } else if (ticket.resultado === 'vencido') {
      vencidos += 1
      conteo.vencidos += 1
    }
  }
  const total = tickets.length
  return {
    total,
    cumplidos,
    vencidos,
    porcentaje: total === 0 ? null : Math.round((cumplidos / total) * 1000) / 10,
    porPrioridad,
  }
}

export function reporteSlaCsv(
  db: Base,
  actor: UsuarioPublico,
  filtros: FiltrosReporteSla,
  ahora: Date,
): string {
  const tickets = ticketsReporteSla(db, actor, filtros, ahora)
  const filas = tickets.map((ticket) => [
    ticket.id,
    ticket.titulo,
    ticket.prioridad,
    ticket.estado,
    ticket.creadoEn,
    ticket.venceEn,
    ticket.resultado,
  ])
  return armarCsv(ENCABEZADOS_CSV, filas)
}

function ticketsReporteSla(
  db: Base,
  actor: UsuarioPublico,
  filtros: FiltrosReporteSla,
  ahora: Date,
): TicketReporteSla[] {
  if (actor.rol !== 'admin' || actor.empresaId === null) {
    throw new ErrorApp(403, 'prohibido', 'No tienes permiso para ver este reporte.')
  }
  const zona = horarioLaboralDeEmpresa(db, actor.empresaId).zona
  const filtro: FiltroDatosReporte = {
    empresaId: actor.empresaId,
    desde: inicioDelDiaEnZona(filtros.desde, zona).toISOString(),
    hasta: diaSiguienteEnZona(filtros.hasta, zona).toISOString(),
  }
  return listarTicketsSla(db, filtro).map((fila) => aTicketReporte(fila, ahora))
}

function aTicketReporte(fila: TicketSlaRow, ahora: Date): TicketReporteSla {
  return {
    id: fila.id,
    titulo: fila.titulo,
    prioridad: prioridadValida(fila.prioridad),
    estado: estadoValido(fila.estado),
    creadoEn: fila.creado_en,
    venceEn: fila.vence_en,
    resultado: resultadoSla(fila, ahora),
  }
}

function resultadoSla(fila: TicketSlaRow, ahora: Date): ResultadoSla {
  const resuelto = fila.estado === 'resuelto' || fila.estado === 'cerrado'
  if (resuelto) {
    const resueltoEn = fila.resuelto_en ?? fila.vence_en
    return Date.parse(resueltoEn) <= Date.parse(fila.vence_en) ? 'cumplido' : 'vencido'
  }
  return Date.parse(fila.vence_en) < ahora.getTime() ? 'vencido' : 'en_tiempo'
}

function conteosVaciosPorPrioridad(): Record<Prioridad, ConteoSla> {
  const vacio = (): ConteoSla => ({ total: 0, cumplidos: 0, vencidos: 0 })
  return {
    baja: vacio(),
    media: vacio(),
    alta: vacio(),
    urgente: vacio(),
  }
}

function prioridadValida(valor: string): Prioridad {
  if (esPrioridad(valor)) return valor
  throw new Error('Prioridad inválida en la base')
}

function estadoValido(valor: string): EstadoTicket {
  for (const estado of ESTADOS_TICKET) {
    if (valor === estado) return estado
  }
  throw new Error('Estado inválido en la base')
}
