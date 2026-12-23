import type { Usuario } from '#Domain/Entities/Usuario'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { IAdministradorRepository } from '#Domain/Interfaces/IAdministradorRepository'

/**
 * Donos vêm da configuração e gerenciam a equipe; admins vêm do banco e só cuidam das questões.
 * Como o dono não está no banco, ninguém consegue removê-lo pelo painel.
 */
export class EquipeService {
  private readonly donos: Set<string>

  constructor(
    private readonly admins: IAdministradorRepository,
    emailsDosDonos: string,
  ) {
    this.donos = new Set(emailsDosDonos.split(',').map(e => e.trim().toLowerCase()).filter(Boolean))
  }

  ehDono(usuario: Usuario) {
    return this.donos.has(usuario.email)
  }

  /** O dono também é admin. */
  async ehAdmin(usuario: Usuario) {
    return this.ehDono(usuario) || this.admins.existe(usuario.email)
  }

  async listar() {
    return { donos: [...this.donos], admins: await this.admins.listar() }
  }

  async adicionar(email: string, agora = Date.now()) {
    const normalizado = email.trim().toLowerCase()
    const novo = this.donos.has(normalizado) ? null : await this.admins.adicionar(normalizado, agora)
    if (!novo) throw new ErroDeNegocio('conflito', 'Esta pessoa já faz parte da equipe')
    return novo
  }

  async remover(id: number) {
    if (!(await this.admins.remover(id))) throw new ErroDeNegocio('nao_encontrado', 'Admin não encontrado')
  }
}
