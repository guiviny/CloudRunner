import type { RepositorioDeAdministradores } from '../application/portas'
import type { Administrador } from '../domain/administrador'

const COLUNAS = `id, email, adicionado_em AS adicionadoEm,
  (SELECT apelido FROM usuarios u WHERE u.email = administradores.email LIMIT 1) AS apelido`

export const administradoresD1 = (db: D1Database): RepositorioDeAdministradores => ({
  async existe(email) {
    return (await db.prepare('SELECT 1 FROM administradores WHERE email = ?').bind(email).first()) !== null
  },

  async listar() {
    const { results } = await db.prepare(`SELECT ${COLUNAS} FROM administradores ORDER BY email`).all<Administrador>()
    return results
  },

  salvar(email) {
    return db
      .prepare(`INSERT INTO administradores (email, adicionado_em) VALUES (?, ?) ON CONFLICT (email) DO NOTHING RETURNING ${COLUNAS}`)
      .bind(email, Date.now())
      .first<Administrador>()
  },

  async remover(id) {
    const { meta } = await db.prepare('DELETE FROM administradores WHERE id = ?').bind(id).run()
    return meta.changes > 0
  },
})
