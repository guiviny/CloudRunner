// O que os casos de uso precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { Prova, ProvaFinalizada, Resultado } from '../domain/prova'

export interface RepositorioDeProvas {
  salvar(prova: Prova): Promise<void>
  buscar(id: string): Promise<Prova | null>
  /** Devolve false se a prova já tinha sido finalizada. */
  finalizar(id: string, resultado: Resultado): Promise<boolean>
  historico(usuarioId: string, limite: number): Promise<ProvaFinalizada[]>
}

export interface UsaProvas {
  provas: RepositorioDeProvas
}
