import { sha256 } from '../application/hash'
import type { RepositorioDeSessoes } from '../application/portas'
import type { Usuario } from '../domain/usuario'

/** Guarda só o hash do token: quem ler o banco não consegue usar as sessões. */
export class SessoesD1 implements RepositorioDeSessoes {
  constructor(private readonly db: D1Database) {}

  async criar(token: string, usuarioId: string, duracaoMs: number) {
    const agora = Date.now()
    await this.db.batch([
      this.db.prepare('DELETE FROM sessoes WHERE usuario_id = ? AND expira_em <= ?').bind(usuarioId, agora),
      this.db
        .prepare('INSERT INTO sessoes (token_hash, usuario_id, expira_em) VALUES (?, ?, ?)')
        .bind(await sha256(token), usuarioId, agora + duracaoMs),
    ])
  }

  async buscarUsuario(token: string) {
    return this.db
      .prepare(
        `SELECT u.id, u.email, u.apelido FROM sessoes s JOIN usuarios u ON u.id = s.usuario_id
         WHERE s.token_hash = ? AND s.expira_em > ?`,
      )
      .bind(await sha256(token), Date.now())
      .first<Usuario>()
  }

  async encerrar(token: string) {
    await this.db.prepare('DELETE FROM sessoes WHERE token_hash = ?').bind(await sha256(token)).run()
  }

  async apagarVencidas() {
    // Sem índice em expira_em: ele custaria uma gravação por login, e esta leitura é só uma por dia
    await this.db.prepare('DELETE FROM sessoes WHERE expira_em <= ?').bind(Date.now()).run()
  }
}
