// O que os serviços precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { AtividadeDoDia } from '../domain/ofensiva'

export interface RepositorioDeAtividade {
  /** Todos os dias com atividade, do mais antigo para o mais recente. */
  listar(usuarioId: string): Promise<AtividadeDoDia[]>
  /** Soma ao que já houver no dia, mesmo com pedidos simultâneos. */
  somar(usuarioId: string, atividade: AtividadeDoDia): Promise<void>
}
