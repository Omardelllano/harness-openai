import type { Base } from './db.ts'

export interface SesionRow {
  id: number
  usuario_id: number
  token_hash: string
  expira_en: string
}

export function crearSesion(
  db: Base,
  usuarioId: number,
  tokenHash: string,
  expiraEn: string,
): void {
  db.prepare('INSERT INTO sesiones (usuario_id, token_hash, expira_en) VALUES (?, ?, ?)').run(
    usuarioId,
    tokenHash,
    expiraEn,
  )
}

export function sesionPorTokenHash(db: Base, tokenHash: string): SesionRow | null {
  const fila = db
    .prepare('SELECT id, usuario_id, token_hash, expira_en FROM sesiones WHERE token_hash = ?')
    .get(tokenHash) as Record<string, unknown> | undefined
  if (!fila) return null
  return {
    id: Number(fila.id),
    usuario_id: Number(fila.usuario_id),
    token_hash: String(fila.token_hash),
    expira_en: String(fila.expira_en),
  }
}

export function borrarSesionPorTokenHash(db: Base, tokenHash: string): void {
  db.prepare('DELETE FROM sesiones WHERE token_hash = ?').run(tokenHash)
}
