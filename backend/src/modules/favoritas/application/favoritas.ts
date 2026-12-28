import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { QuestaoFavorita } from '../domain/favorita'
import type { RepositorioDeFavoritas } from './portas'

export class ServicoDeFavoritas {
  constructor(private readonly repositorio: RepositorioDeFavoritas) {}

  listar(usuarioId: string): Promise<QuestaoFavorita[]> {
    return this.repositorio.listar(usuarioId)
  }

  async marcar(usuarioId: string, questaoId: number): Promise<void> {
    if (!(await this.repositorio.salvar(usuarioId, questaoId))) throw new ErroDeNegocio('nao_encontrado', 'Questão não encontrada')
  }

  desmarcar(usuarioId: string, questaoId: number): Promise<void> {
    return this.repositorio.remover(usuarioId, questaoId)
  }
}
