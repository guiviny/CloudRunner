// O que os casos de uso precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { Administrador } from '../domain/administrador'

export interface RepositorioDeAdministradores {
  existe(email: string): Promise<boolean>
  listar(): Promise<Administrador[]>
  /** Devolve null se o e-mail já estiver cadastrado. */
  salvar(email: string): Promise<Administrador | null>
  remover(id: number): Promise<boolean>
}

export interface UsaDonos {
  /** E-mails definidos na configuração. */
  donos: string[]
}

export interface UsaAdministradores {
  administradores: RepositorioDeAdministradores
}
