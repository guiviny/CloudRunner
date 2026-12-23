import { Usuario } from '#Domain/Entities/Usuario'
import type { ISessaoRepository } from '#Domain/Interfaces/ISessaoRepository'

/** Guarda só o hash do token: quem ler o banco não consegue usar as sessões. */
export class SessaoRepository implements ISessaoRepository {
  constructor(private readonly db: D1Database) {}

  async criar(token: string, usuarioId: string, expiraEm: number, agora: number) {
    await this.db.batch([
      this.db.prepare('DELETE FROM sessoes WHERE usuario_id = ? AND expira_em <= ?').bind(usuarioId, agora),
      this.db
        .prepare('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)')
        .bind(await hash(token), usuarioId, expiraEm),
    ])
  }

  async buscarUsuario(token: string, agora: number) {
    const l = await this.db
      .prepare(
        `SELECT u.id, u.email, u.apelido FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.token_hash = ? AND s.expira_em > ?`,
      )
      .bind(await hash(token), agora)
      .first<{ id: string; email: string; apelido: string }>()
    return l && new Usuario(l.id, l.email, l.apelido)
  }

  async encerrar(token: string) {
    await this.db.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await hash(token)).run()
  }
}

async function hash(token: string) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, '0')).join('')
}
