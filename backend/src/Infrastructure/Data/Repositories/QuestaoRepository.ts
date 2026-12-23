import type { NovaQuestao, Questao } from '#Domain/Entities/Questao'
import type { IQuestaoRepository } from '#Domain/Interfaces/IQuestaoRepository'

interface Linha {
  id: number
  topico: string
  enunciado: string
  alternativas: string
  corretas: string
  explicacao: string
}

const COLUNAS = 'q.id, q.topico, q.enunciado, q.alternativas, q.corretas, q.explicacao'

const paraQuestao = (l: Linha): Questao => ({
  ...l,
  alternativas: JSON.parse(l.alternativas),
  corretas: JSON.parse(l.corretas),
})

// Listas vão como um único parâmetro JSON: o D1 aceita no máximo 100 parâmetros por consulta.
export class QuestaoRepository implements IQuestaoRepository {
  constructor(private readonly db: D1Database) {}

  async sortear(quantidade: number, topicos: string[]) {
    // "posicao" numera as questões dentro de cada tópico em ordem aleatória. Pegar as
    // menores posições distribui o sorteio igualmente, e só as escolhidas são lidas por inteiro.
    const { results } = await this.db
      .prepare(
        `SELECT ${COLUNAS} FROM (
           SELECT id FROM (
             SELECT id, ROW_NUMBER() OVER (PARTITION BY topico ORDER BY random()) AS posicao
             FROM questoes
             WHERE ativa = 1 AND (?2 = '[]' OR topico IN (SELECT value FROM json_each(?2)))
           ) ORDER BY posicao, random() LIMIT ?1
         ) s JOIN questoes q ON q.id = s.id ORDER BY random()`,
      )
      .bind(quantidade, JSON.stringify(topicos))
      .all<Linha>()
    return results.map(paraQuestao)
  }

  async buscarPorIds(ids: number[]) {
    const { results } = await this.db
      .prepare(`SELECT ${COLUNAS} FROM questoes q WHERE q.id IN (SELECT value FROM json_each(?))`)
      .bind(JSON.stringify(ids))
      .all<Linha>()
    return results.map(paraQuestao)
  }

  async listarTopicos() {
    const { results } = await this.db
      .prepare('SELECT topico, COUNT(*) AS questoes FROM questoes WHERE ativa = 1 GROUP BY topico ORDER BY topico')
      .all<{ topico: string; questoes: number }>()
    return results
  }

  async listar({ topico, limite, pular }: { topico?: string; limite: number; pular: number }) {
    const filtro = 'q.ativa = 1 AND (?1 IS NULL OR q.topico = ?1)'
    const [linhas, contagem] = await this.db.batch([
      this.db
        .prepare(`SELECT ${COLUNAS} FROM questoes q WHERE ${filtro} ORDER BY q.id DESC LIMIT ?2 OFFSET ?3`)
        .bind(topico ?? null, limite, pular),
      this.db.prepare(`SELECT COUNT(*) AS total FROM questoes q WHERE ${filtro}`).bind(topico ?? null),
    ])
    return {
      questoes: (linhas!.results as Linha[]).map(paraQuestao),
      total: (contagem!.results as { total: number }[])[0]!.total,
    }
  }

  async salvarTodas(questoes: NovaQuestao[], agora: number) {
    const { results } = await this.db
      .prepare(
        `INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em)
         SELECT value ->> 'topico', value ->> 'enunciado', value -> 'alternativas', value -> 'corretas', value ->> 'explicacao', ?2
         FROM json_each(?1) WHERE true RETURNING id`,
      )
      .bind(JSON.stringify(questoes), agora)
      .all<{ id: number }>()
    return results.map(r => r.id)
  }

  async substituir(id: number, nova: NovaQuestao, agora: number) {
    // batch é uma transação: ou cria a nova e desativa a antiga, ou nada muda
    const [criada] = await this.db.batch<{ id: number }>([
      this.db
        .prepare(
          `INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em)
           SELECT ?2, ?3, ?4, ?5, ?6, ?7 WHERE EXISTS (SELECT 1 FROM questoes WHERE id = ?1 AND ativa = 1)
           RETURNING id`,
        )
        .bind(id, nova.topico, nova.enunciado, JSON.stringify(nova.alternativas), JSON.stringify(nova.corretas), nova.explicacao, agora),
      this.db.prepare('UPDATE questoes SET ativa = 0 WHERE id = ?').bind(id),
    ])
    return criada!.results[0]?.id ?? null
  }

  async desativar(id: number) {
    const { meta } = await this.db.prepare('UPDATE questoes SET ativa = 0 WHERE id = ? AND ativa = 1').bind(id).run()
    return meta.changes > 0
  }
}
