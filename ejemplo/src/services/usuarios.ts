import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'

import type { Base } from '../data/db.ts'
import { empresaPorId } from '../data/empresas.ts'
import {
  guardarIntentoFallido,
  insertarUsuario,
  limpiarIntentos,
  marcarSuperadmin,
  usuarioPorEmail,
  type UsuarioRow,
} from '../data/usuarios.ts'
import { ErrorApp } from '../shared/errores.ts'

export const PASSWORD_MINIMO = 10
export const INTENTOS_MAXIMOS = 5
export const MINUTOS_BLOQUEO = 15

export type Rol = 'cliente' | 'agente' | 'admin' | 'superadmin'

export interface UsuarioPublico {
  id: number
  email: string
  nombre: string
  rol: Rol
  empresaId: number | null
}

export interface DatosRegistro {
  email: string
  password: string
  nombre: string
}

export interface DatosRegistroCliente extends DatosRegistro {
  empresaId: number
}

export interface DatosNuevoUsuario extends DatosRegistro {
  rol: Rol
}

interface DatosCuenta extends DatosNuevoUsuario {
  empresaId: number | null
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase()
}

export function aUsuarioPublico(usuario: UsuarioRow): UsuarioPublico {
  return {
    id: usuario.id,
    email: usuario.email,
    nombre: usuario.nombre,
    rol: rolValido(usuario.rol),
    empresaId: usuario.empresa_id,
  }
}

export function registrarCliente(db: Base, datos: DatosRegistroCliente): UsuarioPublico {
  if (!empresaPorId(db, datos.empresaId)) {
    throw new ErrorApp(400, 'empresa_invalida', 'Esa empresa no existe.')
  }
  return crearCuenta(db, { ...datos, rol: 'cliente' }, datos.empresaId)
}

export function crearUsuario(
  db: Base,
  actor: UsuarioPublico,
  datos: DatosNuevoUsuario,
): UsuarioPublico {
  if (actor.rol !== 'admin' || actor.empresaId === null) {
    throw new ErrorApp(403, 'prohibido', 'No tienes permiso para hacer esto.')
  }
  return crearCuenta(db, datos, actor.empresaId)
}

export function asegurarAdminInicial(
  db: Base,
  datos: { email: string; password: string; nombre: string },
): void {
  const email = normalizarEmail(datos.email)
  const existente = usuarioPorEmail(db, email)
  if (existente) {
    if (existente.rol !== 'superadmin' || existente.empresa_id !== null) {
      marcarSuperadmin(db, existente.id)
    }
    return
  }
  insertarCuenta(db, { ...datos, email, rol: 'superadmin', empresaId: null })
}

export function autenticar(db: Base, datos: { email: string; password: string }, ahora: Date): UsuarioPublico {
  const usuario = usuarioPorEmail(db, normalizarEmail(datos.email))
  if (!usuario) throw errorCredenciales()

  const ahoraMs = ahora.getTime()
  const bloqueadoHasta = usuario.bloqueado_hasta ? Date.parse(usuario.bloqueado_hasta) : null
  if (bloqueadoHasta !== null && bloqueadoHasta > ahoraMs) throw errorBloqueada()

  const intentos = bloqueadoHasta !== null ? 0 : usuario.intentos_fallidos
  if (!passwordCorrecta(datos.password, usuario.password_salt, usuario.password_hash)) {
    registrarFallo(db, usuario.id, intentos + 1, ahoraMs)
    throw errorCredenciales()
  }

  limpiarIntentos(db, usuario.id)
  return aUsuarioPublico(usuario)
}

export function asegurarCorreoDisponible(db: Base, email: string): void {
  if (usuarioPorEmail(db, normalizarEmail(email))) {
    throw new ErrorApp(409, 'correo_repetido', 'Ese correo ya tiene cuenta. Inicia sesión.')
  }
}

export function hashearPassword(password: string): { hash: string; sal: string } {
  const sal = randomBytes(16)
  const hash = scryptSync(password, sal, 64)
  return { hash: hash.toString('hex'), sal: sal.toString('hex') }
}

function crearCuenta(db: Base, datos: DatosNuevoUsuario, empresaId: number | null): UsuarioPublico {
  const email = normalizarEmail(datos.email)
  asegurarCorreoDisponible(db, email)
  return aUsuarioPublico(insertarCuenta(db, { ...datos, email, empresaId }))
}

function insertarCuenta(db: Base, datos: DatosCuenta): UsuarioRow {
  const { hash, sal } = hashearPassword(datos.password)
  return insertarUsuario(db, {
    email: normalizarEmail(datos.email),
    nombre: datos.nombre.trim(),
    rol: datos.rol,
    passwordHash: hash,
    passwordSalt: sal,
    empresaId: datos.empresaId,
  })
}

function passwordCorrecta(password: string, salHex: string, hashHex: string): boolean {
  const esperado = Buffer.from(hashHex, 'hex')
  const actual = scryptSync(password, Buffer.from(salHex, 'hex'), 64)
  return esperado.length === actual.length && timingSafeEqual(esperado, actual)
}

function registrarFallo(db: Base, usuarioId: number, intentos: number, ahoraMs: number): void {
  if (intentos >= INTENTOS_MAXIMOS) {
    const hasta = new Date(ahoraMs + MINUTOS_BLOQUEO * 60 * 1000).toISOString()
    guardarIntentoFallido(db, usuarioId, intentos, hasta)
    return
  }
  guardarIntentoFallido(db, usuarioId, intentos, null)
}

function rolValido(rol: string): Rol {
  if (rol === 'cliente' || rol === 'agente' || rol === 'admin' || rol === 'superadmin') {
    return rol
  }
  throw new Error('Rol inválido en la base')
}

function errorCredenciales(): ErrorApp {
  return new ErrorApp(401, 'credenciales_invalidas', 'Correo o contraseña incorrectos.')
}

function errorBloqueada(): ErrorApp {
  return new ErrorApp(429, 'cuenta_bloqueada', 'Demasiados intentos fallidos. Intenta más tarde.')
}
