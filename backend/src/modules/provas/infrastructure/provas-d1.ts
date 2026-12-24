import type { RepositorioDeProvas } from '../application/portas'
import type { Prova, ProvaFinalizada } from '../domain/prova'

export const provasD1 = (db: D1Database): RepositorioDeProvas => ({
  async salvar(p) {
    await db
      .prepare('INSERT INTO provas (id, usuario_id, questoes, total, iniciada_em, expira_em) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(p.id, p.usuarioId, JSON.stringify(p.questoes), p.questoes.length, p.iniciadaEm, p.expiraEm)
      .run()
  },

  async buscar(id) {
    const linha = await db
      .prepare(
        `SELECT id, usuario_id AS usuarioId, questoes, iniciada_em AS iniciadaEm, expira_em AS expiraEm,
           finalizada_em AS finalizadaEm FROM provas WHERE id = ?`,
      )
      .bind(id)
      .first<Omit<Prova, 'questoes'> & { questoes: string }>()
    return linha && { ...linha, questoes: JSON.parse(linha.questoes) }
  },

  async finalizar(id, r) {
    const { meta } = await db
      .prepare(
        'UPDATE provas SET finalizada_em = ?, acertos = ?, pontos = ?, vale_ranking = ? WHERE id = ? AND finalizada_em IS NULL',
      )
      .bind(Date.now(), r.acertos, r.pontos, r.valeRanking ? 1 : 0, id)
      .run()
    return meta.changes > 0
  },

  async historico(usuarioId, limite) {
    const { results } = await db
      .prepare(
        `SELECT id, finalizada_em AS finalizadaEm, acertos, total, pontos, vale_ranking AS valeRanking FROM provas
         WHERE usuario_id = ? AND finalizada_em IS NOT NULL ORDER BY finalizada_em DESC LIMIT ?`,
      )
      .bind(usuarioId, limite)
      .all<Omit<ProvaFinalizada, 'valeRanking'> & { valeRanking: number }>()
    return results.map(p => ({ ...p, valeRanking: p.valeRanking === 1 }))
  },
})
