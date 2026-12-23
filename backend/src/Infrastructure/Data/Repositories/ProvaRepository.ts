import type { Prova } from '#Domain/Entities/Prova'
import type { IProvaRepository } from '#Domain/Interfaces/IProvaRepository'
import type { PosicaoRanking } from '#Domain/ValueObjects/PosicaoRanking'
import type { Resultado } from '#Domain/ValueObjects/Resultado'

interface Linha {
  id: string
  usuario_id: string | null
  questoes: string
  iniciada_em: number
  expira_em: number
  finalizada_em: number | null
}

export class ProvaRepository implements IProvaRepository {
  constructor(private readonly db: D1Database) {}

  async salvar(p: Prova) {
    await this.db
      .prepare('INSERT INTO provas (id, usuario_id, questoes, total, iniciada_em, expira_em) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(p.id, p.usuarioId, JSON.stringify(p.questoes), p.questoes.length, p.iniciadaEm, p.expiraEm)
      .run()
  }

  async buscar(id: string): Promise<Prova | null> {
    const l = await this.db
      .prepare('SELECT id, usuario_id, questoes, iniciada_em, expira_em, finalizada_em FROM provas WHERE id = ?')
      .bind(id)
      .first<Linha>()
    return (
      l && {
        id: l.id,
        usuarioId: l.usuario_id,
        questoes: JSON.parse(l.questoes),
        iniciadaEm: l.iniciada_em,
        expiraEm: l.expira_em,
        finalizadaEm: l.finalizada_em,
      }
    )
  }

  async finalizar(id: string, r: Resultado, agora: number) {
    const { meta } = await this.db
      .prepare(
        'UPDATE provas SET finalizada_em = ?, acertos = ?, pontos = ?, vale_ranking = ? WHERE id = ? AND finalizada_em IS NULL',
      )
      .bind(agora, r.acertos, r.pontos, r.valeRanking ? 1 : 0, id)
      .run()
    return meta.changes > 0
  }

  async historico(usuarioId: string, limite: number) {
    const { results } = await this.db
      .prepare(
        `SELECT id, finalizada_em, acertos, total, pontos, vale_ranking FROM provas
         WHERE usuario_id = ? AND finalizada_em IS NOT NULL ORDER BY finalizada_em DESC LIMIT ?`,
      )
      .bind(usuarioId, limite)
      .all<{ id: string; finalizada_em: number; acertos: number; total: number; pontos: number; vale_ranking: number }>()
    return results.map(({ finalizada_em, vale_ranking, ...p }) => ({
      ...p,
      finalizadaEm: finalizada_em,
      valeRanking: vale_ranking === 1,
    }))
  }

  async ranking(limite: number) {
    // Conta só a melhor prova de cada dia (horário de Brasília), para que
    // repetir muitas provas não valha mais do que estudar.
    const { results } = await this.db
      .prepare(
        `SELECT RANK() OVER (ORDER BY SUM(melhor) DESC) AS posicao, u.apelido, SUM(melhor) AS pontos
         FROM (
           SELECT usuario_id, MAX(pontos) AS melhor FROM provas WHERE vale_ranking = 1
           GROUP BY usuario_id, date(finalizada_em / 1000, 'unixepoch', '-3 hours')
         ) d JOIN usuarios u ON u.id = d.usuario_id
         GROUP BY u.id HAVING SUM(melhor) > 0 ORDER BY posicao, u.apelido LIMIT ?`,
      )
      .bind(limite)
      .all<PosicaoRanking>()
    return results
  }
}
