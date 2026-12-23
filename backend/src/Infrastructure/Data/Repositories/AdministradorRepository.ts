import type { IAdministradorRepository } from '#Domain/Interfaces/IAdministradorRepository'
import type { Administrador } from '#Domain/ValueObjects/Administrador'

const COLUNAS = `id, email, adicionado_em AS adicionadoEm,
  (SELECT apelido FROM usuarios u WHERE u.email = administradores.email LIMIT 1) AS apelido`

export class AdministradorRepository implements IAdministradorRepository {
  constructor(private readonly db: D1Database) {}

  async existe(email: string) {
    return (await this.db.prepare('SELECT 1 FROM administradores WHERE email = ?').bind(email).first()) !== null
  }

  async listar() {
    const { results } = await this.db.prepare(`SELECT ${COLUNAS} FROM administradores ORDER BY email`).all<Administrador>()
    return results
  }

  adicionar(email: string, agora: number) {
    return this.db
      .prepare(`INSERT INTO administradores (email, adicionado_em) VALUES (?, ?) ON CONFLICT (email) DO NOTHING RETURNING ${COLUNAS}`)
      .bind(email, agora)
      .first<Administrador>()
  }

  async remover(id: number) {
    const { meta } = await this.db.prepare('DELETE FROM administradores WHERE id = ?').bind(id).run()
    return meta.changes > 0
  }
}
