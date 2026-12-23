import type { Administrador } from '#Domain/ValueObjects/Administrador'

export interface IAdministradorRepository {
  existe(email: string): Promise<boolean>
  listar(): Promise<Administrador[]>
  /** Devolve null se o e-mail já estiver cadastrado. */
  adicionar(email: string, agora: number): Promise<Administrador | null>
  remover(id: number): Promise<boolean>
}
