import type { RepositorioDeUsuarios } from '../application/portas'
import type { Apelido } from '../domain/apelido'
import type { Usuario } from '../domain/usuario'

export class UsuariosD1 implements RepositorioDeUsuarios {
  constructor(private readonly db: D1Database) {}

  async buscarOuCriar({ googleId, email, apelido }: { googleId: string; email: string; apelido: Apelido }) {
    const usuario = await this.db
      .prepare(
        `INSERT INTO usuarios (id, google_id, email, apelido, criado_em) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (google_id) DO UPDATE SET email = excluded.email RETURNING id, email, apelido`,
      )
      .bind(crypto.randomUUID(), googleId, email, apelido.valor, Date.now())
      .first<Usuario>()
    return usuario!
  }

  async salvarApelido(id: string, apelido: Apelido) {
    // OR IGNORE: se o apelido já existe, nenhuma linha muda
    const { meta } = await this.db.prepare('UPDATE OR IGNORE usuarios SET apelido = ? WHERE id = ?').bind(apelido.valor, id).run()
    return meta.changes > 0
  }

  async excluir(id: string) {
    // Sessões, provas, respostas, favoritas e reportes saem junto, pelo ON DELETE CASCADE
    await this.db.batch([
      this.db.prepare('DELETE FROM administradores WHERE email = (SELECT email FROM usuarios WHERE id = ?)').bind(id),
      this.db.prepare('DELETE FROM usuarios WHERE id = ?').bind(id),
    ])
  }
}
