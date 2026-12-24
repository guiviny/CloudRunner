// O que os casos de uso precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { NovaQuestao, Questao, QuestaoComAutor } from '../domain/questao'

export interface RepositorioDeQuestoes {
  /** Sorteia questões ativas distribuindo-as igualmente entre os tópicos. */
  sortear(quantidade: number, topicos: string[]): Promise<Questao[]>
  /** Inclui as desativadas, para corrigir provas já iniciadas. */
  buscar(ids: number[]): Promise<Questao[]>
  listarTopicos(): Promise<{ topico: string; questoes: number }[]>
  listar(filtro: { topico?: string; limite: number; pular: number }): Promise<{ questoes: QuestaoComAutor[]; total: number }>
  salvar(questoes: NovaQuestao[], autorId: string | null): Promise<number[]>
  /** Troca uma questão ativa por outra; devolve o novo id, ou null se não existir. */
  substituir(id: number, nova: NovaQuestao, autorId: string): Promise<number | null>
  desativar(id: number): Promise<boolean>
  /** Ignora as questões que o aluno já tinha respondido. */
  registrarPrimeirasRespostas(usuarioId: string, respostas: { questaoId: number; acertou: boolean }[]): Promise<void>
}

export interface UsaQuestoes {
  questoes: RepositorioDeQuestoes
}
