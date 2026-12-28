// O que os serviços precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { PosicaoNoRanking } from '../domain/ranking'

export interface RepositorioDeRanking {
  /** Só quem tem pontos, de quem tem mais para quem tem menos; nos empates, pela ordem do apelido. */
  primeiros(limite: number): Promise<Omit<PosicaoNoRanking, 'posicao'>[]>
}
