import { enTransaccion, type Base } from './db.ts'
import { insertarHistorial } from './historial.ts'
import { insertarUsuario, type DatosUsuarioNuevo, type UsuarioRow } from './usuarios.ts'

export interface EmpresaRow {
  id: number
  nombre: string
}

export interface DatosEmpresaConAdmin {
  nombre: string
  admin: Omit<DatosUsuarioNuevo, 'empresaId'>
}

export interface HorarioEmpresaRow {
  zona: string
  abre: string
  cierra: string
  dias: string
}

export interface TicketActivoRow {
  id: number
  prioridad: string
  creadoEn: string
  venceEn: string
}

export interface CambioVenceEn {
  ticketId: number
  antes: string
  despues: string
}

export function empresaPorId(db: Base, id: number): EmpresaRow | null {
  const fila = db
    .prepare('SELECT id, nombre FROM empresas WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined
  if (!fila) return null
  return { id: Number(fila.id), nombre: String(fila.nombre) }
}

export function insertarEmpresaConAdmin(
  db: Base,
  datos: DatosEmpresaConAdmin,
): { empresa: EmpresaRow; admin: UsuarioRow } {
  return enTransaccion(db, () => {
    const resultado = db
      .prepare('INSERT INTO empresas (nombre) VALUES (?)')
      .run(datos.nombre)
    const empresaId = Number(resultado.lastInsertRowid)
    const admin = insertarUsuario(db, { ...datos.admin, empresaId })
    const empresa = empresaPorId(db, empresaId)
    if (!empresa) throw new Error('No se pudo leer la empresa recién creada')
    return { empresa, admin }
  })
}

export function horarioDeEmpresa(db: Base, empresaId: number): HorarioEmpresaRow | null {
  const fila = db
    .prepare(
      `SELECT horario_zona, horario_abre, horario_cierra, horario_dias
       FROM empresas WHERE id = ?`,
    )
    .get(empresaId) as Record<string, unknown> | undefined
  if (
    !fila ||
    fila.horario_zona === null ||
    fila.horario_abre === null ||
    fila.horario_cierra === null ||
    fila.horario_dias === null
  ) {
    return null
  }
  return {
    zona: String(fila.horario_zona),
    abre: String(fila.horario_abre),
    cierra: String(fila.horario_cierra),
    dias: String(fila.horario_dias),
  }
}

export function ticketsActivosDeEmpresa(db: Base, empresaId: number): TicketActivoRow[] {
  const filas = db
    .prepare(
      `SELECT id, prioridad, creado_en, vence_en
       FROM tickets
       WHERE empresa_id = ? AND estado IN ('abierto', 'en_proceso')
       ORDER BY id ASC`,
    )
    .all(empresaId) as Record<string, unknown>[]
  return filas.map((fila) => ({
    id: Number(fila.id),
    prioridad: String(fila.prioridad),
    creadoEn: String(fila.creado_en),
    venceEn: String(fila.vence_en),
  }))
}

export function guardarHorarioYRecalcular(
  db: Base,
  empresaId: number,
  horario: HorarioEmpresaRow,
  cambios: CambioVenceEn[],
  usuarioId: number,
  creadoEn: string,
): void {
  enTransaccion(db, () => {
    db.prepare(
      `UPDATE empresas
       SET horario_zona = ?, horario_abre = ?, horario_cierra = ?, horario_dias = ?
       WHERE id = ?`,
    ).run(horario.zona, horario.abre, horario.cierra, horario.dias, empresaId)
    const actualizar = db.prepare(
      `UPDATE tickets SET vence_en = ?
       WHERE id = ? AND estado IN ('abierto', 'en_proceso')`,
    )
    for (const cambio of cambios) {
      actualizar.run(cambio.despues, cambio.ticketId)
      insertarHistorial(db, {
        ticketId: cambio.ticketId,
        campo: 'venceEn',
        antes: cambio.antes,
        despues: cambio.despues,
        usuarioId,
        creadoEn,
      })
    }
  })
}
