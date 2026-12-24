import { Hono } from 'hono'
import { abrirBase } from './data/db.ts'
import { rutasAuth } from './routes/auth.ts'
import { rutasBuscar } from './routes/buscar.ts'
import { rutasComentarios } from './routes/comentarios.ts'
import { rutasEmpresas } from './routes/empresas.ts'
import { rutasHistorial } from './routes/historial.ts'
import { rutasReportes } from './routes/reportes.ts'
import { rutasSalud } from './routes/salud.ts'
import { rutasTickets } from './routes/tickets.ts'
import { rutasUsuarios } from './routes/usuarios.ts'
import { asegurarAdminInicial } from './services/usuarios.ts'
import { ErrorApp } from './shared/errores.ts'

export interface Opciones {
  /** Ruta del archivo SQLite. Por defecto, en memoria. */
  db?: string
  /** Reloj de la aplicación. Las pruebas lo reemplazan. */
  ahora?: () => Date
  /** Administrador que existe desde el arranque. */
  adminInicial?: { email: string; password: string; nombre: string }
}

export function crearApp(opciones: Opciones = {}) {
  const db = abrirBase(opciones.db ?? ':memory:')
  const ahora = opciones.ahora ?? (() => new Date())
  if (opciones.adminInicial) asegurarAdminInicial(db, opciones.adminInicial)
  const app = new Hono()
  app.onError((e, c) => {
    if (e instanceof ErrorApp) return c.json({ error: { codigo: e.codigo, mensaje: e.message } }, e.estado)
    console.error(e)
    return c.json({ error: { codigo: 'interno', mensaje: 'Error interno' } }, 500)
  })
  app.notFound((c) => c.json({ error: { codigo: 'no_encontrado', mensaje: 'Ruta no encontrada' } }, 404))
  app.route('/salud', rutasSalud(db))
  app.route('/auth', rutasAuth(db, ahora))
  app.route('/empresas', rutasEmpresas(db, ahora))
  app.route('/usuarios', rutasUsuarios(db, ahora))
  app.route('/tickets', rutasTickets(db, ahora))
  app.route('/tickets', rutasComentarios(db, ahora))
  app.route('/tickets', rutasHistorial(db, ahora))
  app.route('/buscar', rutasBuscar(db, ahora))
  app.route('/reportes', rutasReportes(db, ahora))
  return app
}
