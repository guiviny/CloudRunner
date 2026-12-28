import { ErroDeNegocio } from '../../../shared/domain/erros'
import type { Administrador } from '../domain/administrador'
import type { RepositorioDeAdministradores } from './portas'

/**
 * Donos vêm da configuração e gerenciam a equipe; admins vêm do banco e só cuidam das questões.
 * Como o dono não está no banco, ninguém consegue removê-lo pelo painel.
 */
export class ServicoDeEquipe {
  constructor(
    private readonly donos: string[],
    private readonly administradores: RepositorioDeAdministradores,
  ) {}

  ehDono(email: string): boolean {
    return this.donos.includes(email)
  }

  /** O dono também é admin. */
  async ehAdmin(email: string): Promise<boolean> {
    return this.ehDono(email) || this.administradores.existe(email)
  }

  async listar() {
    return { donos: this.donos, admins: await this.administradores.listar() }
  }

  async adicionarAdmin(email: string): Promise<Administrador> {
    const novo = this.ehDono(email) ? null : await this.administradores.salvar(email)
    if (!novo) throw new ErroDeNegocio('conflito', 'Esta pessoa já faz parte da equipe')
    return novo
  }

  async removerAdmin(id: number): Promise<void> {
    if (!(await this.administradores.remover(id))) throw new ErroDeNegocio('nao_encontrado', 'Admin não encontrado')
  }
}
