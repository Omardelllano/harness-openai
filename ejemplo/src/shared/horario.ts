const MS_POR_MINUTO = 60 * 1000
const MS_POR_HORA = 60 * MS_POR_MINUTO
const MS_POR_SEGUNDO = 1000

export const ZONA_DEFECTO = 'UTC'

export interface HorarioLaboral {
  zona: string
  dias: readonly number[]
  aperturaMinutos: number
  cierreMinutos: number
}

export const HORARIO_DEFECTO: HorarioLaboral = {
  zona: ZONA_DEFECTO,
  dias: [1, 2, 3, 4, 5],
  aperturaMinutos: 9 * 60,
  cierreMinutos: 18 * 60,
}

interface PartesFecha {
  anio: number
  mes: number
  dia: number
}

interface PartesFechaHora extends PartesFecha {
  hora: number
  minuto: number
  segundo: number
}

export function minutosDelDia(hora: string): number {
  const [horas, minutos] = hora.split(':').map(Number)
  return (horas ?? 0) * 60 + (minutos ?? 0)
}

export function esZonaHorariaValida(zona: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: zona })
    return true
  } catch {
    return false
  }
}

export function sumarHorasLaborales(
  desde: Date,
  horas: number,
  horario: HorarioLaboral,
): Date {
  let restante = horas * MS_POR_HORA
  let actual = new Date(desde.getTime())
  let fecha = fechaLocal(actual.getTime(), horario.zona)
  while (restante > 0) {
    const ventana = ventanaDelDia(fecha, horario)
    if (ventana && actual.getTime() < ventana.cierre.getTime()) {
      if (actual.getTime() < ventana.apertura.getTime()) {
        actual = ventana.apertura
      }
      const disponible = ventana.cierre.getTime() - actual.getTime()
      const uso = Math.min(restante, disponible)
      restante -= uso
      actual = new Date(actual.getTime() + uso)
    }
    if (restante > 0) fecha = sumarDia(fecha)
  }
  return actual
}

export function inicioDelDiaEnZona(fecha: string, zona: string): Date {
  const partes = partesDeFecha(fecha)
  return instanteLocalEnZona(zona, partes, 0)
}

export function diaSiguienteEnZona(fecha: string, zona: string): Date {
  const siguiente = sumarDia(partesDeFecha(fecha))
  return instanteLocalEnZona(zona, siguiente, 0)
}

function ventanaDelDia(
  fecha: PartesFecha,
  horario: HorarioLaboral,
): { apertura: Date; cierre: Date } | null {
  const diaSemana = new Date(Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia)).getUTCDay()
  if (!horario.dias.includes(diaSemana)) return null
  return {
    apertura: instanteLocalEnZona(horario.zona, fecha, horario.aperturaMinutos),
    cierre: instanteLocalEnZona(horario.zona, fecha, horario.cierreMinutos),
  }
}

function instanteLocalEnZona(
  zona: string,
  fecha: PartesFecha,
  minutosDelDia: number,
): Date {
  const hora = Math.floor(minutosDelDia / 60)
  const minuto = minutosDelDia % 60
  const reloj = Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia, hora, minuto)
  const primerDesfase = desfaseEnMs(reloj, zona)
  const segundoDesfase = desfaseEnMs(reloj - primerDesfase, zona)
  return new Date(reloj - segundoDesfase)
}

function desfaseEnMs(instante: number, zona: string): number {
  const partes = fechaHoraLocal(instante, zona)
  const comoUtc = Date.UTC(
    partes.anio,
    partes.mes - 1,
    partes.dia,
    partes.hora,
    partes.minuto,
    partes.segundo,
  )
  const base = Math.floor(instante / MS_POR_SEGUNDO) * MS_POR_SEGUNDO
  return comoUtc - base
}

function fechaLocal(instante: number, zona: string): PartesFecha {
  const partes = fechaHoraLocal(instante, zona)
  return { anio: partes.anio, mes: partes.mes, dia: partes.dia }
}

function fechaHoraLocal(instante: number, zona: string): PartesFechaHora {
  const formateador = new Intl.DateTimeFormat('en-US', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  })
  const partes = formateador.formatToParts(new Date(instante))
  const valor = (tipo: 'year' | 'month' | 'day' | 'hour' | 'minute' | 'second'): number =>
    Number(partes.find((parte) => parte.type === tipo)?.value)
  return {
    anio: valor('year'),
    mes: valor('month'),
    dia: valor('day'),
    hora: valor('hour'),
    minuto: valor('minute'),
    segundo: valor('second'),
  }
}

function sumarDia(fecha: PartesFecha): PartesFecha {
  const siguiente = new Date(Date.UTC(fecha.anio, fecha.mes - 1, fecha.dia + 1))
  return {
    anio: siguiente.getUTCFullYear(),
    mes: siguiente.getUTCMonth() + 1,
    dia: siguiente.getUTCDate(),
  }
}

function partesDeFecha(fecha: string): PartesFecha {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  return { anio: anio ?? 0, mes: mes ?? 1, dia: dia ?? 1 }
}
