import type { RepositorioDeRanking } from '../application/portas'
import type { PosicaoNoRanking } from '../domain/ranking'

export const rankingD1 = (db: D1Database): RepositorioDeRanking => ({
  async listar(limite) {
    // Conta só a melhor prova de cada dia (horário de Brasília), para que
    // repetir muitas provas não valha mais do que estudar.
    const { results } = await db
      .prepare(
        `SELECT RANK() OVER (ORDER BY SUM(melhor) DESC) AS posicao, u.apelido, SUM(melhor) AS pontos
         FROM (
           SELECT usuario_id, MAX(pontos) AS melhor FROM provas WHERE vale_ranking = 1
           GROUP BY usuario_id, date(finalizada_em / 1000, 'unixepoch', '-3 hours')
         ) d JOIN usuarios u ON u.id = d.usuario_id
         GROUP BY u.id HAVING SUM(melhor) > 0 ORDER BY posicao, u.apelido LIMIT ?`,
      )
      .bind(limite)
      .all<PosicaoNoRanking>()
    return results
  },
})
