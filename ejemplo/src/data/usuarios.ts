import type { Base } from './db.ts'

export interface UsuarioRow {
  id: number
  email: string
  nombre: string
  rol: string
  password_hash: string
  password_salt: string
  intentos_fallidos: number
  bloqueado_hasta: string | null
  empresa_id: number | null
}

export interface DatosUsuarioNuevo {
  email: string
  nombre: string
  rol: string
  passwordHash: string
  passwordSalt: string
  empresaId: number | null
}

const COLUMNAS = `id, email, nombre, rol, password_hash, password_salt,
  intentos_fallidos, bloqueado_hasta, empresa_id`

export function usuarioPorEmail(db: Base, email: string): UsuarioRow | null {
  const fila = db
    .prepare(`SELECT ${COLUMNAS} FROM usuarios WHERE email = ?`)
    .get(email) as Record<string, unknown> | undefined
  return aUsuario(fila)
}

export function usuarioPorId(db: Base, id: number): UsuarioRow | null {
  const fila = db
    .prepare(`SELECT ${COLUMNAS} FROM usuarios WHERE id = ?`)
    .get(id) as Record<string, unknown> | undefined
  return aUsuario(fila)
}

export function insertarUsuario(db: Base, datos: DatosUsuarioNuevo): UsuarioRow {
  const resultado = db
    .prepare(
      `INSERT INTO usuarios (email, password_hash, password_salt, nombre, rol, empresa_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(
      datos.email,
      datos.passwordHash,
      datos.passwordSalt,
      datos.nombre,
      datos.rol,
      datos.empresaId,
    )
  const fila = db
    .prepare(`SELECT ${COLUMNAS} FROM usuarios WHERE id = ?`)
    .get(Number(resultado.lastInsertRowid)) as Record<string, unknown> | undefined
  const usuario = aUsuario(fila)
  if (!usuario) throw new Error('No se pudo leer el usuario recién creado')
  return usuario
}

export function guardarIntentoFallido(
  db: Base,
  id: number,
  intentos: number,
  bloqueadoHasta: string | null,
): void {
  db.prepare('UPDATE usuarios SET intentos_fallidos = ?, bloqueado_hasta = ? WHERE id = ?').run(
    intentos,
    bloqueadoHasta,
    id,
  )
}

export function limpiarIntentos(db: Base, id: number): void {
  db.prepare('UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?').run(id)
}

export function marcarSuperadmin(db: Base, id: number): void {
  db.prepare("UPDATE usuarios SET rol = 'superadmin', empresa_id = NULL WHERE id = ?").run(id)
}

function aUsuario(fila: Record<string, unknown> | undefined): UsuarioRow | null {
  if (!fila) return null
  return {
    id: Number(fila.id),
    email: String(fila.email),
    nombre: String(fila.nombre),
    rol: String(fila.rol),
    password_hash: String(fila.password_hash),
    password_salt: String(fila.password_salt),
    intentos_fallidos: Number(fila.intentos_fallidos),
    bloqueado_hasta: fila.bloqueado_hasta === null ? null : String(fila.bloqueado_hasta),
    empresa_id: fila.empresa_id === null ? null : Number(fila.empresa_id),
  }
}
