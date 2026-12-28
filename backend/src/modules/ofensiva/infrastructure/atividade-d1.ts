import type { RepositorioDeAtividade } from '../application/portas'
import type { AtividadeDoDia } from '../domain/ofensiva'

export class AtividadeD1 implements RepositorioDeAtividade {
  constructor(private readonly db: D1Database) {}

  async listar(usuarioId: string) {
    const { results } = await this.db
      .prepare('SELECT dia, respostas FROM atividade_diaria WHERE usuario_id = ? ORDER BY dia')
      .bind(usuarioId)
      .all<AtividadeDoDia>()
    return results
  }

  async somar(usuarioId: string, { dia, respostas }: AtividadeDoDia) {
    // Somar no próprio comando: dois envios simultâneos não apagam um ao outro
    await this.db
      .prepare(
        `INSERT INTO atividade_diaria (usuario_id, dia, respostas) VALUES (?, ?, ?)
         ON CONFLICT (usuario_id, dia) DO UPDATE SET respostas = respostas + excluded.respostas`,
      )
      .bind(usuarioId, dia, respostas)
      .run()
  }
}
