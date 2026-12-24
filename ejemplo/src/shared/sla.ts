import {
  HORARIO_DEFECTO,
  sumarHorasLaborales,
  type HorarioLaboral,
} from './horario.ts'

export const PRIORIDADES = ['baja', 'media', 'alta', 'urgente'] as const
export const HORAS_SLA: Record<(typeof PRIORIDADES)[number], number> = {
  alta: 8,
  media: 24,
  baja: 72,
  urgente: 4,
}
const MS_POR_HORA = 60 * 60 * 1000

export type Prioridad = (typeof PRIORIDADES)[number]

export function esPrioridad(valor: string): valor is Prioridad {
  return valor === 'baja' || valor === 'media' || valor === 'alta' || valor === 'urgente'
}

export function calcularVenceEn(
  prioridad: Prioridad,
  creadoEn: string,
  horario: HorarioLaboral = HORARIO_DEFECTO,
): string {
  const creadoMs = Date.parse(creadoEn)
  if (Number.isNaN(creadoMs)) throw new Error('Fecha de creación inválida en la base')
  const creado = new Date(creadoMs)
  const vence =
    prioridad === 'urgente'
      ? new Date(creadoMs + HORAS_SLA.urgente * MS_POR_HORA)
      : sumarHorasLaborales(creado, HORAS_SLA[prioridad], horario)
  return vence.toISOString()
}
