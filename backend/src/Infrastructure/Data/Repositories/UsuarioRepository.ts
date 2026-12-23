import type { Usuario } from '#Domain/Entities/Usuario'
import type { IUsuarioRepository } from '#Domain/Interfaces/IUsuarioRepository'

export class UsuarioRepository implements IUsuarioRepository {
  constructor(private readonly db: D1Database) {}

  async buscarOuCriar(googleId: string, email: string, apelido: string, agora: number) {
    const usuario = await this.db
      .prepare(
        `INSERT INTO usuarios (id, google_id, email, apelido, criado_em) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (google_id) DO UPDATE SET email = excluded.email RETURNING id, email, apelido`,
      )
      .bind(crypto.randomUUID(), googleId, email, apelido, agora)
      .first<Usuario>()
    return usuario!
  }

  async mudarApelido(id: string, apelido: string) {
    // OR IGNORE: se o apelido já existe, nenhuma linha muda
    const { meta } = await this.db.prepare('UPDATE OR IGNORE usuarios SET apelido = ? WHERE id = ?').bind(apelido, id).run()
    return meta.changes > 0
  }

  async excluir(id: string) {
    await this.db.prepare('DELETE FROM usuarios WHERE id = ?').bind(id).run()
  }
}
