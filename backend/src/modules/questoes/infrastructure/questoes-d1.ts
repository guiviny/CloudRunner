import type { RepositorioDeQuestoes } from '../application/portas'
import { calcularDificuldade, calcularPercentualDeAcerto } from '../domain/dificuldade'
import type { Questao, QuestaoComAutor } from '../domain/questao'

type Linha = Omit<Questao, 'alternativas' | 'corretas' | 'percentualDeAcerto' | 'dificuldade'> & {
  alternativas: string
  corretas: string
  responderam: number
  acertaram: number
}

const COLUNAS = 'q.id, q.topico, q.enunciado, q.alternativas, q.corretas, q.explicacao, q.responderam, q.acertaram'

const paraQuestao = <L extends Linha>({ responderam, acertaram, ...l }: L) => {
  const percentualDeAcerto = calcularPercentualDeAcerto(responderam, acertaram)
  return {
    ...l,
    alternativas: JSON.parse(l.alternativas) as Questao['alternativas'],
    corretas: JSON.parse(l.corretas) as Questao['corretas'],
    percentualDeAcerto,
    dificuldade: calcularDificuldade(percentualDeAcerto),
  }
}

// Listas vão como um único parâmetro JSON: o D1 aceita no máximo 100 parâmetros por consulta.
export const questoesD1 = (db: D1Database): RepositorioDeQuestoes => ({
  async sortear(quantidade, topicos) {
    // "posicao" numera as questões dentro de cada tópico em ordem aleatória. Pegar as
    // menores posições distribui o sorteio igualmente, e só as escolhidas são lidas por inteiro.
    const { results } = await db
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
  },

  async buscar(ids) {
    const { results } = await db
      .prepare(`SELECT ${COLUNAS} FROM questoes q WHERE q.id IN (SELECT value FROM json_each(?))`)
      .bind(JSON.stringify(ids))
      .all<Linha>()
    return results.map(paraQuestao)
  },

  async listarTopicos() {
    const { results } = await db
      .prepare('SELECT topico, COUNT(*) AS questoes FROM questoes WHERE ativa = 1 GROUP BY topico ORDER BY topico')
      .all<{ topico: string; questoes: number }>()
    return results
  },

  async listar({ topico, limite, pular }) {
    const filtro = 'q.ativa = 1 AND (?1 IS NULL OR q.topico = ?1)'
    const [linhas, contagem] = await db.batch([
      db
        .prepare(
          `SELECT ${COLUNAS}, u.apelido AS autor FROM questoes q LEFT JOIN usuarios u ON u.id = q.autor_id
           WHERE ${filtro} ORDER BY q.id DESC LIMIT ?2 OFFSET ?3`,
        )
        .bind(topico ?? null, limite, pular),
      db.prepare(`SELECT COUNT(*) AS total FROM questoes q WHERE ${filtro}`).bind(topico ?? null),
    ])
    return {
      questoes: (linhas!.results as (Linha & Pick<QuestaoComAutor, 'autor'>)[]).map(paraQuestao),
      total: (contagem!.results as { total: number }[])[0]!.total,
    }
  },

  async salvar(questoes, autorId) {
    const { results } = await db
      .prepare(
        `INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em, autor_id)
         SELECT value ->> 'topico', value ->> 'enunciado', value -> 'alternativas', value -> 'corretas', value ->> 'explicacao', ?2, ?3
         FROM json_each(?1) WHERE true RETURNING id`,
      )
      .bind(JSON.stringify(questoes), Date.now(), autorId)
      .all<{ id: number }>()
    return results.map(r => r.id)
  },

  async substituir(id, nova, autorId) {
    // batch é uma transação: ou cria a nova e desativa a antiga, ou nada muda
    const [criada] = await db.batch<{ id: number }>([
      db
        .prepare(
          `INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em, autor_id)
           SELECT ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE EXISTS (SELECT 1 FROM questoes WHERE id = ?1 AND ativa = 1)
           RETURNING id`,
        )
        .bind(id, nova.topico, nova.enunciado, JSON.stringify(nova.alternativas), JSON.stringify(nova.corretas), nova.explicacao, Date.now(), autorId),
      db.prepare('UPDATE questoes SET ativa = 0 WHERE id = ?').bind(id),
    ])
    return criada!.results[0]?.id ?? null
  },

  async desativar(id) {
    const { meta } = await db.prepare('UPDATE questoes SET ativa = 0 WHERE id = ? AND ativa = 1').bind(id).run()
    return meta.changes > 0
  },

  async registrarPrimeirasRespostas(usuarioId, respostas) {
    // Um gatilho no banco atualiza os totais da questão a cada linha nova
    await db
      .prepare(
        `INSERT OR IGNORE INTO primeiras_respostas (questao_id, usuario_id, acertou)
         SELECT value ->> 'questaoId', ?2, value ->> 'acertou' FROM json_each(?1)`,
      )
      .bind(JSON.stringify(respostas), usuarioId)
      .run()
  },
})
