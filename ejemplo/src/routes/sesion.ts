import type { MiddlewareHandler } from 'hono'

import { usuarioPorToken } from '../services/sesiones.ts'
import type { UsuarioPublico } from '../services/usuarios.ts'
import { ErrorApp } from '../shared/errores.ts'

export type Entorno = {
  Variables: {
    usuario: UsuarioPublico
    token: string
  }
}

type Base = Parameters<typeof usuarioPorToken>[0]

export function crearConSesion(db: Base, ahora: () => Date): MiddlewareHandler<Entorno> {
  return async (c, next) => {
    const token = extraerBearer(c.req.header('authorization'))
    if (!token) throw errorSinSesion()
    const usuario = usuarioPorToken(db, token, ahora())
    if (!usuario) throw errorSinSesion()
    c.set('usuario', usuario)
    c.set('token', token)
    await next()
  }
}

function extraerBearer(encabezado: string | undefined): string | null {
  if (!encabezado) return null
  const coincidencia = /^Bearer\s+(\S+)$/i.exec(encabezado.trim())
  return coincidencia?.[1] ?? null
}

function errorSinSesion(): ErrorApp {
  return new ErrorApp(401, 'sin_sesion', 'Necesitas iniciar sesión.')
}
