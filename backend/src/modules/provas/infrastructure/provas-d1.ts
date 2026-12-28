import type { EntregaDeVisitante, RepositorioDeProvas } from '../application/portas'
import { type DadosDaProva, Prova, type ProvaFinalizada, type Resultado } from '../domain/prova'

/** Em questoes q: a primeira versão da questão, igual em todas as edições dela. */
const ORIGEM = 'COALESCE(q.origem, q.id)'

export class ProvasD1 implements RepositorioDeProvas {
  constructor(private readonly db: D1Database) {}

  async salvar(p: Prova, limites: { maximo: number; janelaMs: number }[]) {
    // Contar e gravar no mesmo comando: pedidos simultâneos não passam do limite
    const dentroDosLimites = limites.map(() => '(SELECT COUNT(*) FROM provas WHERE origem = ?7 AND iniciada_em > ?) < ?').join(' AND ')
    const { meta } = await this.db
      .prepare(
        // origem repete a conta porque tem o índice por data de início, que torna a contagem barata
        `INSERT INTO provas (id, usuario_id, questoes, total, iniciada_em, expira_em, origem)
         SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7 WHERE ${dentroDosLimites}`,
      )
      .bind(
        p.id, p.usuarioId, JSON.stringify(p.questoes), p.questoes.length, p.iniciadaEm, p.expiraEm, p.usuarioId,
        ...limites.flatMap(l => [p.iniciadaEm - l.janelaMs, l.maximo]),
      )
      .run()
    return meta.changes > 0
  }

  async buscar(id: string) {
    const linha = await this.db
      .prepare(
        `SELECT id, usuario_id AS usuarioId, questoes, iniciada_em AS iniciadaEm, expira_em AS expiraEm,
           finalizada_em AS finalizadaEm FROM provas WHERE id = ?`,
      )
      .bind(id)
      .first<Omit<DadosDaProva, 'questoes'> & { questoes: string }>()
    return linha && new Prova({ ...linha, questoes: JSON.parse(linha.questoes) })
  }

  async questoesEmAberto(usuarioId: string, limite: number) {
    const { results } = await this.db
      .prepare(
        // A edição de uma questão tem outro id e, quase sempre, o mesmo gabarito
        `WITH origens AS (
           SELECT DISTINCT ${ORIGEM} AS id FROM provas p CROSS JOIN json_each(p.questoes) j CROSS JOIN questoes q ON q.id = j.value
           WHERE p.usuario_id = ? AND p.finalizada_em IS NULL AND p.expira_em >= ?
         )
         SELECT id FROM origens UNION ALL SELECT q.id FROM origens o CROSS JOIN questoes q ON q.origem = o.id`,
      )
      .bind(usuarioId, limite)
      .all<{ id: number }>()
    return results.map(r => r.id)
  }

  async gabaritoJaVisto(p: Prova) {
    if (!p.usuarioId) return false
    const vista = await this.db
      .prepare(
        `SELECT 1 FROM provas p CROSS JOIN json_each(p.questoes) j CROSS JOIN questoes q ON q.id = j.value
         WHERE p.usuario_id = ?1 AND p.finalizada_em >= ?2 AND p.id <> ?3
           AND ${ORIGEM} IN (SELECT ${ORIGEM} FROM json_each(?4) j CROSS JOIN questoes q ON q.id = j.value) LIMIT 1`,
      )
      .bind(p.usuarioId, p.iniciadaEm, p.id, JSON.stringify(p.questoes))
      .first()
    return vista !== null
  }

  async finalizar(id: string, r: Resultado) {
    const { meta } = await this.db
      .prepare(
        'UPDATE provas SET finalizada_em = ?, acertos = ?, pontos = ?, vale_ranking = ? WHERE id = ? AND finalizada_em IS NULL',
      )
      .bind(Date.now(), r.acertos, r.pontos, r.valeRanking ? 1 : 0, id)
      .run()
    return meta.changes > 0
  }

  async apagarVencidas(limite: number) {
    await this.db.prepare('DELETE FROM provas WHERE expira_em < ? AND (usuario_id IS NULL OR finalizada_em IS NULL)').bind(limite).run()
  }

  async registrarEntregaDeVisitante(e: EntregaDeVisitante) {
    // A chave primária decide em caso de envios simultâneos. O conflito não grava nada
    const [, valida] = await this.db.batch<{ respostasHash: string; pontos: number }>([
      this.db
        .prepare(
          `INSERT INTO entregas_de_visitante (prova_hash, respostas_hash, pontos, expira_em) VALUES (?, ?, ?, ?)
           ON CONFLICT (prova_hash) DO NOTHING`,
        )
        .bind(e.provaHash, e.respostasHash, e.pontos, e.expiraEm),
      this.db
        .prepare('SELECT respostas_hash AS respostasHash, pontos FROM entregas_de_visitante WHERE prova_hash = ?')
        .bind(e.provaHash),
    ])
    return valida!.results[0]!
  }

  async apagarEntregasDeVisitante(limite: number) {
    await this.db.prepare('DELETE FROM entregas_de_visitante WHERE expira_em < ?').bind(limite).run()
  }

  async acertoRecente(usuarioId: string, provas: number) {
    const soma = await this.db
      .prepare(
        `SELECT COALESCE(SUM(acertos), 0) AS acertos, COALESCE(SUM(total), 0) AS total FROM (
           SELECT acertos, total FROM provas WHERE usuario_id = ? AND vale_ranking = 1 ORDER BY finalizada_em DESC LIMIT ?
         )`,
      )
      .bind(usuarioId, provas)
      .first<{ acertos: number; total: number }>()
    return soma!
  }

  async historico(usuarioId: string, limite: number) {
    const { results } = await this.db
      .prepare(
        `SELECT id, finalizada_em AS finalizadaEm, acertos, total, pontos, vale_ranking AS valeRanking FROM provas
         WHERE usuario_id = ? AND finalizada_em IS NOT NULL ORDER BY finalizada_em DESC LIMIT ?`,
      )
      .bind(usuarioId, limite)
      .all<Omit<ProvaFinalizada, 'valeRanking'> & { valeRanking: number }>()
    return results.map(p => ({ ...p, valeRanking: p.valeRanking === 1 }))
  }
}
