import type { RepositorioDeReportes } from '../application/portas'
import type { Reporte, ReporteAberto } from '../domain/reporte'

const ABERTOS = 'FROM reportes r JOIN questoes q ON q.id = r.questao_id WHERE r.resolvido_em IS NULL AND q.ativa = 1'

export class ReportesD1 implements RepositorioDeReportes {
  constructor(private readonly db: D1Database) {}

  async salvar(usuarioId: string, questaoId: number, { motivo, comentario }: Reporte) {
    const salvo = await this.db
      .prepare(
        `INSERT INTO reportes (questao_id, usuario_id, motivo, comentario, criado_em)
         SELECT id, ?2, ?3, ?4, ?5 FROM questoes WHERE id = ?1 AND ativa = 1
         ON CONFLICT (questao_id, usuario_id) DO UPDATE
           SET motivo = excluded.motivo, comentario = excluded.comentario, criado_em = excluded.criado_em
           WHERE resolvido_em IS NULL
         RETURNING id`,
      )
      .bind(questaoId, usuarioId, motivo, comentario, Date.now())
      .first()
    if (salvo) return 'salvo'
    const ativa = await this.db.prepare('SELECT 1 FROM questoes WHERE id = ? AND ativa = 1').bind(questaoId).first()
    return ativa ? 'analisado' : 'indisponivel'
  }

  async listarAbertos({ limite, pular }: { limite: number; pular: number }) {
    const [linhas, contagem] = await this.db.batch([
      this.db
        .prepare(
          `WITH pagina AS (
             SELECT r.questao_id, COUNT(*) AS quantidade, MIN(r.criado_em) AS primeiro ${ABERTOS}
             GROUP BY r.questao_id ORDER BY quantidade DESC, primeiro, r.questao_id LIMIT ?1 OFFSET ?2
           )
           SELECT r.questao_id AS questaoId, r.id, r.motivo, r.comentario, u.apelido AS autor, r.criado_em AS criadoEm
           FROM pagina p JOIN reportes r ON r.questao_id = p.questao_id AND r.resolvido_em IS NULL
           JOIN usuarios u ON u.id = r.usuario_id
           ORDER BY p.quantidade DESC, p.primeiro, p.questao_id, r.criado_em DESC, r.id DESC`,
        )
        .bind(limite, pular),
      this.db.prepare(`SELECT COUNT(DISTINCT r.questao_id) AS total ${ABERTOS}`),
    ])
    // O Map mantém a ordem em que as questões chegaram
    const porQuestao = new Map<number, ReporteAberto[]>()
    for (const { questaoId, ...reporte } of linhas!.results as (ReporteAberto & { questaoId: number })[])
      porQuestao.set(questaoId, [...(porQuestao.get(questaoId) ?? []), reporte])
    return {
      questoes: [...porQuestao].map(([questaoId, reportes]) => ({ questaoId, reportes })),
      total: (contagem!.results as { total: number }[])[0]!.total,
    }
  }

  async encerrar(ids: number[]) {
    await this.db
      .prepare('UPDATE reportes SET resolvido_em = ?2 WHERE resolvido_em IS NULL AND id IN (SELECT value FROM json_each(?1))')
      .bind(JSON.stringify(ids), Date.now())
      .run()
  }
}
