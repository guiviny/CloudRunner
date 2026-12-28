import type { RepositorioDeQuestoes } from '../application/portas'
import type { RespostasNoTopico } from '../domain/acerto-por-topico'
import { Desempenho } from '../domain/dificuldade'
import { embaralhar } from '../domain/embaralhar'
import { FabricaDeQuestoes } from '../domain/fabrica'
import { type NovaQuestao, Questao } from '../domain/questao'
import { type FiltroDoSorteio, type Situacao, sortearIds } from '../domain/sorteio'
import { Catalogo, type ItemDoCatalogo } from './catalogo'

interface Linha {
  id: number
  topico: string
  enunciado: string
  alternativas: string
  corretas: string
  explicacao: string
  responderam: number
  acertaram: number
}

const COLUNAS = 'q.id, q.topico, q.enunciado, q.alternativas, q.corretas, q.explicacao, q.responderam, q.acertaram'

const paraQuestao = ({ id, topico, enunciado, explicacao, ...l }: Linha): Questao =>
  FabricaDeQuestoes.restaurar({
    id,
    topico,
    enunciado,
    explicacao,
    alternativas: JSON.parse(l.alternativas),
    corretas: JSON.parse(l.corretas),
    desempenho: new Desempenho(l.responderam, l.acertaram),
  })

/** Em primeiras_respostas p: 1 se o aluno acertou na última vez, 0 se errou. */
const ULTIMA = 'COALESCE(p.ultima_acertou, p.acertou)'
const ERROU = `${ULTIMA} = 0`

// Listas vão como um único parâmetro JSON: o D1 aceita no máximo 100 parâmetros por consulta.
export class QuestoesD1 implements RepositorioDeQuestoes {
  constructor(
    private readonly db: D1Database,
    private readonly catalogo = new Catalogo(),
  ) {}

  async sortear(quantidade: number, filtro: FiltroDoSorteio) {
    const { topicos, dificuldades = [], apenas, exceto = [], priorizarIneditasDe } = filtro
    // O D1 cobra por linha lida: as ativas vêm da memória, e só as escolhidas são lidas por inteiro
    const [ativas, naSituacao, respondidas] = await Promise.all([
      this.catalogo.obter(() => this.listarAtivas()),
      apenas ? this.filtroDaSituacao(apenas) : () => true,
      priorizarIneditasDe ? this.idsRespondidos(priorizarIneditasDe) : new Set<number>(),
    ])
    const deFora = new Set(exceto)
    const candidatas = ativas
      .filter(q => (!topicos.length || topicos.includes(q.topico)) && !deFora.has(q.id) && naSituacao(q.id))
      .map(({ id, topico, responderam, acertaram }) => ({
        id,
        topico,
        dificuldade: new Desempenho(responderam, acertaram).dificuldade,
        respondida: respondidas.has(id),
      }))
      .filter(c => !dificuldades.length || dificuldades.includes(c.dificuldade))
    const ids = sortearIds(candidatas, quantidade, filtro)
    return ids.length ? embaralhar(await this.buscar(ids)) : []
  }

  private async listarAtivas() {
    const { results } = await this.db
      .prepare('SELECT id, topico, responderam, acertaram FROM questoes WHERE ativa = 1')
      .all<ItemDoCatalogo>()
    return results
  }

  private async filtroDaSituacao({ situacao, usuarioId }: { situacao: Situacao; usuarioId: string }) {
    if (situacao === 'ineditas') {
      const respondidas = await this.idsRespondidos(usuarioId)
      return (id: number) => !respondidas.has(id)
    }
    const ids = await this.idsDoAluno(
      situacao === 'erradas'
        ? `SELECT p.questao_id AS id FROM primeiras_respostas p WHERE p.usuario_id = ? AND ${ERROU}`
        : 'SELECT f.questao_id AS id FROM favoritas f WHERE f.usuario_id = ?',
      usuarioId,
    )
    return (id: number) => ids.has(id)
  }

  private idsRespondidos(usuarioId: string) {
    return this.idsDoAluno('SELECT p.questao_id AS id FROM primeiras_respostas p WHERE p.usuario_id = ?', usuarioId)
  }

  private async idsDoAluno(sql: string, usuarioId: string) {
    const { results } = await this.db.prepare(sql).bind(usuarioId).all<{ id: number }>()
    return new Set(results.map(r => r.id))
  }

  async buscar(ids: number[]) {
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
        .prepare(
          `SELECT ${COLUNAS}, u.apelido AS autor FROM questoes q LEFT JOIN usuarios u ON u.id = q.autor_id
           WHERE ${filtro} ORDER BY q.id DESC LIMIT ?2 OFFSET ?3`,
        )
        .bind(topico ?? null, limite, pular),
      this.db.prepare(`SELECT COUNT(*) AS total FROM questoes q WHERE ${filtro}`).bind(topico ?? null),
    ])
    return {
      questoes: (linhas!.results as (Linha & { autor: string | null })[]).map(l => ({ questao: paraQuestao(l), autor: l.autor })),
      total: (contagem!.results as { total: number }[])[0]!.total,
    }
  }

  async listarErradas(usuarioId: string, { topico, limite, pular }: { topico?: string; limite: number; pular: number }) {
    const erradas = `FROM primeiras_respostas p JOIN questoes q ON q.id = p.questao_id
      WHERE p.usuario_id = ?1 AND ${ERROU} AND q.ativa = 1 AND (?2 IS NULL OR q.topico = ?2)`
    const [linhas, contagem] = await this.db.batch([
      this.db
        .prepare(`SELECT ${COLUNAS} ${erradas} ORDER BY q.topico, q.id LIMIT ?3 OFFSET ?4`)
        .bind(usuarioId, topico ?? null, limite, pular),
      this.db.prepare(`SELECT COUNT(*) AS total ${erradas}`).bind(usuarioId, topico ?? null),
    ])
    return {
      questoes: (linhas!.results as Linha[]).map(paraQuestao),
      total: (contagem!.results as { total: number }[])[0]!.total,
    }
  }

  async contarRespostasPorTopico(usuarioId: string) {
    const { results } = await this.db
      .prepare(
        `SELECT q.topico, COUNT(*) AS questoes, COUNT(p.questao_id) AS respondidas, COALESCE(SUM(${ULTIMA}), 0) AS acertos
         FROM questoes q LEFT JOIN primeiras_respostas p ON p.questao_id = q.id AND p.usuario_id = ?
         WHERE q.ativa = 1 GROUP BY q.topico`,
      )
      .bind(usuarioId)
      .all<RespostasNoTopico>()
    return results
  }

  async chavesCadastradas(chaves: string[]) {
    const { results } = await this.db
      .prepare('SELECT chave FROM questoes WHERE ativa = 1 AND chave IN (SELECT value FROM json_each(?))')
      .bind(JSON.stringify(chaves))
      .all<{ chave: string }>()
    return results.map(r => r.chave)
  }

  async salvar(questoes: NovaQuestao[], autorId: string | null) {
    const { results } = await this.inserir(questoes, autorId, 'true').all<{ id: number }>()
    this.catalogo.esquecer()
    return results.map(r => r.id)
  }

  async salvarIneditas(questoes: NovaQuestao[], autorId: string) {
    // Conferir e gravar no mesmo comando: importações simultâneas não duplicam questões
    const nenhumaCadastrada = 'NOT EXISTS (SELECT 1 FROM questoes WHERE ativa = 1 AND chave IN (SELECT value FROM json_each(?4)))'
    const { results } = await this.inserir(questoes, autorId, nenhumaCadastrada).all()
    this.catalogo.esquecer()
    return results.length
  }

  /** As chaves vão à parte, em ?4: junto das questões, um arquivo de 1 MB passaria dos 2 MB que o D1 aceita por parâmetro. */
  private inserir(questoes: NovaQuestao[], autorId: string | null, condicao: string) {
    return this.db
      .prepare(
        `INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em, autor_id, chave)
         SELECT value ->> 'topico', value ->> 'enunciado', value -> 'alternativas', value -> 'corretas', value ->> 'explicacao', ?2, ?3, ?4 ->> key
         FROM json_each(?1) WHERE ${condicao} RETURNING id`,
      )
      .bind(JSON.stringify(questoes), Date.now(), autorId, JSON.stringify(questoes.map(q => Questao.chave(q.enunciado))))
  }

  async substituir(id: number, nova: NovaQuestao, autorId: string) {
    // batch é uma transação: ou cria a nova, leva as favoritas para ela e desativa a antiga, ou nada muda
    const [criada] = await this.db.batch<{ id: number }>([
      this.db
        .prepare(
          `INSERT INTO questoes (topico, enunciado, alternativas, corretas, explicacao, criada_em, autor_id, chave, origem)
           SELECT ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, COALESCE(origem, id) FROM questoes WHERE id = ?1 AND ativa = 1
           RETURNING id`,
        )
        .bind(
          id, nova.topico, nova.enunciado, JSON.stringify(nova.alternativas), JSON.stringify(nova.corretas), nova.explicacao,
          Date.now(), autorId, Questao.chave(nova.enunciado),
        ),
      // Com a antiga ainda ativa, a nova acabou de ser criada e tem o maior id
      this.db
        .prepare(
          `UPDATE favoritas SET questao_id = (SELECT MAX(id) FROM questoes)
           WHERE questao_id = ?1 AND EXISTS (SELECT 1 FROM questoes WHERE id = ?1 AND ativa = 1)`,
        )
        .bind(id),
      this.db.prepare('UPDATE questoes SET ativa = 0 WHERE id = ?').bind(id),
    ])
    this.catalogo.esquecer()
    return criada!.results[0]?.id ?? null
  }

  async desativar(id: number) {
    const { meta } = await this.db.prepare('UPDATE questoes SET ativa = 0 WHERE id = ? AND ativa = 1').bind(id).run()
    this.catalogo.esquecer()
    return meta.changes > 0
  }

  async registrarRespostas(usuarioId: string, respostas: { questaoId: number; acertou: boolean }[]) {
    // Um gatilho no banco atualiza os totais da questão a cada linha nova, e só nelas
    await this.db
      .prepare(
        `INSERT INTO primeiras_respostas (questao_id, usuario_id, acertou)
         SELECT value ->> 'questaoId', ?2, value ->> 'acertou' FROM json_each(?1) WHERE true
         ON CONFLICT (questao_id, usuario_id) DO UPDATE SET ultima_acertou = excluded.acertou`,
      )
      .bind(JSON.stringify(respostas), usuarioId)
      .run()
  }
}
