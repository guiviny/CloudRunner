// O que os serviços precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { Reporte, ReporteAberto } from '../domain/reporte'

export interface RepositorioDeReportes {
  /**
   * Substitui o reporte que o aluno já tiver aberto na questão. Não grava se a equipe já o encerrou
   * ("analisado") ou se a questão não existir ou estiver desativada ("indisponivel").
   */
  salvar(usuarioId: string, questaoId: number, reporte: Reporte): Promise<'salvo' | 'analisado' | 'indisponivel'>
  /** Questões ativas com reportes abertos, das mais reportadas para as menos. total: quantas são ao todo. */
  listarAbertos(filtro: { limite: number; pular: number }): Promise<{
    questoes: { questaoId: number; reportes: ReporteAberto[] }[]
    total: number
  }>
  /** Ignora os que já estavam encerrados ou não existem. */
  encerrar(ids: number[]): Promise<void>
}
