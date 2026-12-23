import type { Questao } from '#Domain/Entities/Questao'

/** autor: apelido de quem salvou esta versão. */
export type QuestaoComAutor = Questao & { autor: string | null }

export interface IQuestaoRepository {
  /** Sorteia questões ativas distribuindo-as igualmente entre os tópicos. */
  sortear(quantidade: number, topicos: string[]): Promise<Questao[]>
  /** Inclui as desativadas, para corrigir provas já iniciadas. */
  buscarPorIds(ids: number[]): Promise<Questao[]>
  listarTopicos(): Promise<{ topico: string; questoes: number }[]>
  listar(filtro: { topico?: string; limite: number; pular: number }): Promise<{ questoes: QuestaoComAutor[]; total: number }>
  salvarTodas(questoes: Questao[], autorId: string | null, agora: number): Promise<number[]>
  /** Troca uma questão ativa por outra; devolve o novo id, ou null se não existir. */
  substituir(id: number, nova: Questao, autorId: string | null, agora: number): Promise<number | null>
  desativar(id: number): Promise<boolean>
}
