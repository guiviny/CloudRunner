import type { RepositorioDeSessoes } from '../application/portas'
import type { Usuario } from '../domain/usuario'

/** Guarda só o hash do token: quem ler o banco não consegue usar as sessões. */
export const sessoesD1 = (db: D1Database): RepositorioDeSessoes => ({
  async criar(token, usuarioId, duracaoMs) {
    const agora = Date.now()
    await db.batch([
      db.prepare('DELETE FROM sessoes WHERE usuario_id = ? AND expira_em <= ?').bind(usuarioId, agora),
      db
        .prepare('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)')
        .bind(await hash(token), usuarioId, agora + duracaoMs),
    ])
  },

  async buscarUsuario(token) {
    return db
      .prepare(
        `SELECT u.id, u.email, u.apelido FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.token_hash = ? AND s.expira_em > ?`,
      )
      .bind(await hash(token), Date.now())
      .first<Usuario>()
  },

  async encerrar(token) {
    await db.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await hash(token)).run()
  },
})

async function hash(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
}
