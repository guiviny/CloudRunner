import type { Usuario } from '#Domain/Entities/Usuario'

export interface ISessaoRepository {
  criar(token: string, usuarioId: string, expiraEm: number, agora: number): Promise<void>
  buscarUsuario(token: string, agora: number): Promise<Usuario | null>
  encerrar(token: string): Promise<void>
}
