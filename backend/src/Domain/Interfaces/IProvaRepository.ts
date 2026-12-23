import type { Prova } from '#Domain/Entities/Prova'
import type { PosicaoRanking } from '#Domain/ValueObjects/PosicaoRanking'
import type { Resultado } from '#Domain/ValueObjects/Resultado'
import type { ResumoProva } from '#Domain/ValueObjects/ResumoProva'

export interface IProvaRepository {
  salvar(prova: Prova): Promise<void>
  buscar(id: string): Promise<Prova | null>
  /** Devolve false se a prova já tinha sido finalizada. */
  finalizar(id: string, resultado: Resultado, agora: number): Promise<boolean>
  historico(usuarioId: string, limite: number): Promise<ResumoProva[]>
  ranking(limite: number): Promise<PosicaoRanking[]>
}
