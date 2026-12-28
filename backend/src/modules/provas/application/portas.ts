// O que os serviços precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { Prova, ProvaFinalizada, Resultado } from '../domain/prova'

/** O que fica de uma prova de visitante entregue. */
export interface EntregaDeVisitante {
  provaHash: string
  respostasHash: string
  pontos: number
  expiraEm: number
}

export interface RepositorioDeProvas {
  /** Devolve false, sem salvar, se o aluno já tiver chegado a algum dos limites. */
  salvar(prova: Prova, limites: { maximo: number; janelaMs: number }[]): Promise<boolean>
  buscar(id: string): Promise<Prova | null>
  /** Ids das questões das provas do aluno ainda não entregues e com prazo depois de `limite`, em todas as versões delas. */
  questoesEmAberto(usuarioId: string, limite: number): Promise<number[]>
  /** Se, desde o início desta prova, o aluno recebeu o gabarito de alguma questão dela, em qualquer versão, ao entregar outra. */
  gabaritoJaVisto(prova: Prova): Promise<boolean>
  /** Devolve false se a prova já tinha sido finalizada. */
  finalizar(id: string, resultado: Resultado): Promise<boolean>
  /** Apaga as provas com prazo anterior a `limite`, menos as entregues por quem tem conta, que são o histórico dela. */
  apagarVencidas(limite: number): Promise<void>
  /** Grava só se for a primeira entrega da prova e devolve a que ficou valendo, que pode ser uma anterior. */
  registrarEntregaDeVisitante(entrega: EntregaDeVisitante): Promise<Pick<EntregaDeVisitante, 'respostasHash' | 'pontos'>>
  /** Apaga as entregas de visitante de provas com prazo anterior a `limite`. */
  apagarEntregasDeVisitante(limite: number): Promise<void>
  /** Soma das últimas provas do aluno que valeram para o ranking. */
  acertoRecente(usuarioId: string, provas: number): Promise<{ acertos: number; total: number }>
  historico(usuarioId: string, limite: number): Promise<ProvaFinalizada[]>
}
