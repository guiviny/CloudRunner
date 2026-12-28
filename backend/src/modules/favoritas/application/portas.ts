// O que os serviços precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { QuestaoFavorita } from '../domain/favorita'

export interface RepositorioDeFavoritas {
  /** Só as questões ativas, das marcadas por último para as primeiras. */
  listar(usuarioId: string): Promise<QuestaoFavorita[]>
  /** Marcar de novo não muda nada. Devolve false se a questão não existir ou estiver desativada. */
  salvar(usuarioId: string, questaoId: number): Promise<boolean>
  remover(usuarioId: string, questaoId: number): Promise<void>
}
