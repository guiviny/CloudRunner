import type { Usuario } from '#Domain/Entities/Usuario'

export interface IUsuarioRepository {
  buscarOuCriar(googleId: string, email: string, apelido: string, agora: number): Promise<Usuario>
  /** Devolve false se o apelido já estiver em uso. */
  mudarApelido(id: string, apelido: string): Promise<boolean>
  excluir(id: string): Promise<void>
}
