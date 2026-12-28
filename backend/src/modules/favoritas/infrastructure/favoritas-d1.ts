import type { RepositorioDeFavoritas } from '../application/portas'
import type { QuestaoFavorita } from '../domain/favorita'

export class FavoritasD1 implements RepositorioDeFavoritas {
  constructor(private readonly db: D1Database) {}

  async listar(usuarioId: string) {
    const { results } = await this.db
      .prepare(
        `SELECT q.id, q.topico, q.enunciado FROM favoritas f JOIN questoes q ON q.id = f.questao_id
         WHERE f.usuario_id = ? AND q.ativa = 1 ORDER BY f.criada_em DESC, q.id DESC`,
      )
      .bind(usuarioId)
      .all<QuestaoFavorita>()
    return results
  }

  async salvar(usuarioId: string, questaoId: number) {
    // O DO UPDATE mantém a data, mas faz o RETURNING devolver também a que já era favorita.
    // Assim, só não volta linha quando a questão não existe ou está desativada.
    const linha = await this.db
      .prepare(
        `INSERT INTO favoritas (usuario_id, questao_id, criada_em)
         SELECT ?1, id, ?3 FROM questoes WHERE id = ?2 AND ativa = 1
         ON CONFLICT (usuario_id, questao_id) DO UPDATE SET criada_em = criada_em
         RETURNING questao_id`,
      )
      .bind(usuarioId, questaoId, Date.now())
      .first()
    return linha !== null
  }

  async remover(usuarioId: string, questaoId: number) {
    await this.db.prepare('DELETE FROM favoritas WHERE usuario_id = ? AND questao_id = ?').bind(usuarioId, questaoId).run()
  }
}
