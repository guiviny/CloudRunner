import { type PosicaoNoRanking, posicionar } from '../domain/ranking'
import type { RepositorioDeRanking } from './portas'

const POSICOES_NO_RANKING = 100

export class ServicoDeRanking {
  constructor(private readonly repositorio: RepositorioDeRanking) {}

  async listar(): Promise<PosicaoNoRanking[]> {
    return posicionar(await this.repositorio.primeiros(POSICOES_NO_RANKING))
  }
}
