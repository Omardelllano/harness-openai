export type Estado = 400 | 401 | 403 | 404 | 409 | 429

/** Error esperado: app.ts lo convierte en { error: { codigo, mensaje } }. */
export class ErrorApp extends Error {
  readonly estado: Estado
  readonly codigo: string
  constructor(estado: Estado, codigo: string, mensaje: string) {
    super(mensaje)
    this.estado = estado
    this.codigo = codigo
  }
}
