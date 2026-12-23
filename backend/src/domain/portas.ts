// Interfaces do que é externo. A Infrastructure implementa; a Application só conhece isto.
import type { NovaQuestao, Questao } from './questao'
import type { Prova, Resultado } from './prova'
import type { Usuario } from './usuario'

export interface QuestaoRepository {
  /** Sorteia questões ativas distribuindo-as igualmente entre os tópicos. */
  sortear(quantidade: number, topicos: string[]): Promise<Questao[]>
  /** Inclui as desativadas, para corrigir provas já iniciadas. */
  buscarPorIds(ids: number[]): Promise<Questao[]>
  listarTopicos(): Promise<{ topico: string; questoes: number }[]>
  listar(filtro: { topico?: string; limite: number; pular: number }): Promise<{ questoes: Questao[]; total: number }>
  salvarTodas(questoes: NovaQuestao[], agora: number): Promise<number[]>
  /** Troca uma questão ativa por outra; devolve o novo id, ou null se não existir. */
  substituir(id: number, nova: NovaQuestao, agora: number): Promise<number | null>
  desativar(id: number): Promise<boolean>
}

export interface ProvaRepository {
  salvar(prova: Prova): Promise<void>
  buscar(id: string): Promise<Prova | null>
  /** Devolve false se a prova já tinha sido finalizada. */
  finalizar(id: string, resultado: Resultado, agora: number): Promise<boolean>
  historico(usuarioId: string, limite: number): Promise<ResumoProva[]>
  ranking(limite: number): Promise<PosicaoRanking[]>
}

export interface ResumoProva {
  id: string
  finalizadaEm: number
  acertos: number
  total: number
  pontos: number
  valeRanking: boolean
}

export interface PosicaoRanking {
  posicao: number
  apelido: string
  pontos: number
}

export interface UsuarioRepository {
  buscarOuCriar(googleId: string, email: string, apelido: string, agora: number): Promise<Usuario>
  /** Devolve false se o apelido já estiver em uso. */
  mudarApelido(id: string, apelido: string): Promise<boolean>
  excluir(id: string): Promise<void>
}

export interface SessaoRepository {
  criar(token: string, usuarioId: string, expiraEm: number, agora: number): Promise<void>
  buscarUsuario(token: string, agora: number): Promise<Usuario | null>
  encerrar(token: string): Promise<void>
}

export interface ProvedorLogin {
  urlDeLogin(dados: { estado: string; desafio: string; retorno: string }): string
  /** Troca o código recebido no retorno pela identidade do usuário. */
  identificar(dados: { codigo: string; verificador: string; retorno: string }): Promise<{
    googleId: string
    email: string
  }>
}
