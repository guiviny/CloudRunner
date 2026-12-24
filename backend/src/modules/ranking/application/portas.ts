// O que os casos de uso precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { PosicaoNoRanking } from '../domain/ranking'

export interface RepositorioDeRanking {
  listar(limite: number): Promise<PosicaoNoRanking[]>
}

export interface UsaRanking {
  ranking: RepositorioDeRanking
}
