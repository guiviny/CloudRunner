import type { RepositorioDeUsuarios } from '../application/portas'
import type { Usuario } from '../domain/usuario'

export const usuariosD1 = (db: D1Database): RepositorioDeUsuarios => ({
  async buscarOuCriar({ googleId, email, apelido }) {
    const usuario = await db
      .prepare(
        `INSERT INTO usuarios (id, google_id, email, apelido, criado_em) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (google_id) DO UPDATE SET email = excluded.email RETURNING id, email, apelido`,
      )
      .bind(crypto.randomUUID(), googleId, email, apelido, Date.now())
      .first<Usuario>()
    return usuario!
  },

  async salvarApelido(id, apelido) {
    // OR IGNORE: se o apelido já existe, nenhuma linha muda
    const { meta } = await db.prepare('UPDATE OR IGNORE usuarios SET apelido = ? WHERE id = ?').bind(apelido, id).run()
    return meta.changes > 0
  },

  async excluir(id) {
    // Sessões e provas saem junto, pelo ON DELETE CASCADE
    await db.batch([
      db.prepare('DELETE FROM administradores WHERE email = (SELECT email FROM usuarios WHERE id = ?)').bind(id),
      db.prepare('DELETE FROM usuarios WHERE id = ?').bind(id),
    ])
  },
})
