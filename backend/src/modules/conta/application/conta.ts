import type { RepositorioDeUsuarios } from '../../../shared/application/portas'
import { Apelido } from '../../../shared/domain/apelido'
import { ErroDeNegocio } from '../../../shared/domain/erros'

export class ServicoDeConta {
  constructor(private readonly usuarios: RepositorioDeUsuarios) {}

  async mudarApelido(usuarioId: string, novo: string): Promise<string> {
    const apelido = new Apelido(novo)
    if (!(await this.usuarios.salvarApelido(usuarioId, apelido)))
      throw new ErroDeNegocio('conflito', 'Este apelido já está em uso')
    return apelido.valor
  }

  excluir(usuarioId: string): Promise<void> {
    return this.usuarios.excluir(usuarioId)
  }
}
