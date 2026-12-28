import type { RepositorioDeRanking } from '../application/portas'

export class RankingD1 implements RepositorioDeRanking {
  constructor(private readonly db: D1Database) {}

  async primeiros(limite: number) {
    // Conta só a melhor prova de cada dia (horário de Brasília), para que repetir muitas provas não valha mais do que
    // estudar. Quem soma são os gatilhos da migração 0010, a cada entrega: aqui só se leem os primeiros, pelo índice.
    const { results } = await this.db
      .prepare('SELECT apelido, pontos FROM ranking ORDER BY pontos DESC, apelido LIMIT ?')
      .bind(limite)
      .all<{ apelido: string; pontos: number }>()
    return results
  }
}
