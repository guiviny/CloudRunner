// O que os serviços precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { RespostasNoTopico } from '../domain/acerto-por-topico'
import type { NovaQuestao, Questao } from '../domain/questao'
import type { FiltroDoSorteio } from '../domain/sorteio'

/** autor: apelido de quem salvou esta versão. */
export interface QuestaoComAutor {
  questao: Questao
  autor: string | null
}

export interface RepositorioDeQuestoes {
  /**
   * Sorteia questões ativas que passem em todos os filtros, distribuindo-as igualmente entre os tópicos ou, com pesos,
   * proporcionalmente ao peso de cada um. Se faltarem questões em um deles, os outros completam.
   */
  sortear(quantidade: number, filtro: FiltroDoSorteio): Promise<Questao[]>
  /** Inclui as desativadas, para corrigir provas já iniciadas. */
  buscar(ids: number[]): Promise<Questao[]>
  listarTopicos(): Promise<{ topico: string; questoes: number }[]>
  listar(filtro: { topico?: string; limite: number; pular: number }): Promise<{ questoes: QuestaoComAutor[]; total: number }>
  /** Questões ativas cuja última resposta do aluno foi errada, por tópico. */
  listarErradas(usuarioId: string, filtro: { topico?: string; limite: number; pular: number }): Promise<{ questoes: Questao[]; total: number }>
  /** Um item por tópico com questões ativas, mesmo sem respostas do aluno. */
  contarRespostasPorTopico(usuarioId: string): Promise<RespostasNoTopico[]>
  /** Das chaves recebidas (Questao.chave), devolve as que já têm uma questão ativa. */
  chavesCadastradas(chaves: string[]): Promise<string[]>
  salvar(questoes: NovaQuestao[], autorId: string | null): Promise<number[]>
  /** Salva todas ou, se o enunciado de alguma já tiver uma questão ativa, nenhuma. Devolve quantas salvou. */
  salvarIneditas(questoes: NovaQuestao[], autorId: string): Promise<number>
  /** Troca uma questão ativa por outra; devolve o novo id, ou null se não existir. */
  substituir(id: number, nova: NovaQuestao, autorId: string): Promise<number | null>
  desativar(id: number): Promise<boolean>
  /** A primeira resposta do aluno a cada questão conta nos totais; as seguintes só atualizam a mais recente. */
  registrarRespostas(usuarioId: string, respostas: { questaoId: number; acertou: boolean }[]): Promise<void>
}
