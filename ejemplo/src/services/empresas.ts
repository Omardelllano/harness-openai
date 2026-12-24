import type { Base } from '../data/db.ts'
import {
  guardarHorarioYRecalcular,
  horarioDeEmpresa,
  insertarEmpresaConAdmin,
  ticketsActivosDeEmpresa,
  type CambioVenceEn,
  type HorarioEmpresaRow,
} from '../data/empresas.ts'
import { ErrorApp } from '../shared/errores.ts'
import { HORARIO_DEFECTO, minutosDelDia, type HorarioLaboral } from '../shared/horario.ts'
import { calcularVenceEn, esPrioridad } from '../shared/sla.ts'
import {
  asegurarCorreoDisponible,
  hashearPassword,
  normalizarEmail,
  type UsuarioPublico,
} from './usuarios.ts'

export interface DatosEmpresaNueva {
  nombre: string
  admin: { email: string; password: string; nombre: string }
}

export interface EmpresaCreada {
  id: number
  nombre: string
  adminId: number
}

export interface HorarioEmpresa {
  zona: string
  abre: string
  cierra: string
  dias: number[]
}

export function crearEmpresa(
  db: Base,
  actor: UsuarioPublico,
  datos: DatosEmpresaNueva,
): EmpresaCreada {
  if (actor.rol !== 'superadmin') {
    throw new ErrorApp(403, 'prohibido', 'No tienes permiso para hacer esto.')
  }
  const email = normalizarEmail(datos.admin.email)
  asegurarCorreoDisponible(db, email)
  const { hash, sal } = hashearPassword(datos.admin.password)
  const { empresa, admin } = insertarEmpresaConAdmin(db, {
    nombre: datos.nombre.trim(),
    admin: {
      email,
      nombre: datos.admin.nombre.trim(),
      rol: 'admin',
      passwordHash: hash,
      passwordSalt: sal,
    },
  })
  return { id: empresa.id, nombre: empresa.nombre, adminId: admin.id }
}

export function obtenerHorarioEmpresa(db: Base, actor: UsuarioPublico): HorarioEmpresa {
  const empresaId = empresaAdministrada(actor)
  return aHorarioPublico(horarioDeEmpresa(db, empresaId))
}

export function actualizarHorarioEmpresa(
  db: Base,
  actor: UsuarioPublico,
  datos: HorarioEmpresa,
  ahora: Date,
): HorarioEmpresa {
  const empresaId = empresaAdministrada(actor)
  const horario: HorarioEmpresaRow = {
    zona: datos.zona,
    abre: datos.abre,
    cierra: datos.cierra,
    dias: JSON.stringify(datos.dias),
  }
  const horarioLaboral = aHorarioLaboral(horario)
  const cambios = ticketsActivosDeEmpresa(db, empresaId)
    .map((ticket): CambioVenceEn | null => {
      if (!esPrioridad(ticket.prioridad)) throw new Error('Prioridad inválida en la base')
      const despues = calcularVenceEn(ticket.prioridad, ticket.creadoEn, horarioLaboral)
      if (despues === ticket.venceEn) return null
      return { ticketId: ticket.id, antes: ticket.venceEn, despues }
    })
    .filter((cambio): cambio is CambioVenceEn => cambio !== null)
  guardarHorarioYRecalcular(db, empresaId, horario, cambios, actor.id, ahora.toISOString())
  return aHorarioPublico(horario)
}

export function horarioLaboralDeEmpresa(db: Base, empresaId: number): HorarioLaboral {
  const fila = horarioDeEmpresa(db, empresaId)
  return fila ? aHorarioLaboral(fila) : HORARIO_DEFECTO
}

function empresaAdministrada(actor: UsuarioPublico): number {
  if (actor.rol !== 'admin' || actor.empresaId === null) {
    throw new ErrorApp(403, 'prohibido', 'No tienes permiso para hacer esto.')
  }
  return actor.empresaId
}

function aHorarioLaboral(horario: HorarioEmpresaRow): HorarioLaboral {
  return {
    zona: horario.zona,
    dias: JSON.parse(horario.dias) as number[],
    aperturaMinutos: minutosDelDia(horario.abre),
    cierreMinutos: minutosDelDia(horario.cierra),
  }
}

function aHorarioPublico(horario: HorarioEmpresaRow | null): HorarioEmpresa {
  if (!horario) {
    return {
      zona: HORARIO_DEFECTO.zona,
      abre: horaDesdeMinutos(HORARIO_DEFECTO.aperturaMinutos),
      cierra: horaDesdeMinutos(HORARIO_DEFECTO.cierreMinutos),
      dias: [...HORARIO_DEFECTO.dias],
    }
  }
  return {
    zona: horario.zona,
    abre: horario.abre,
    cierra: horario.cierra,
    dias: JSON.parse(horario.dias) as number[],
  }
}

function horaDesdeMinutos(minutos: number): string {
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  return `${String(horas).padStart(2, '0')}:${String(resto).padStart(2, '0')}`
}
