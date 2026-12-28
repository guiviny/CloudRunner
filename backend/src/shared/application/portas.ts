// O que os serviços precisam do mundo externo. Quem implementa é a pasta infrastructure.
import type { Apelido } from '../domain/apelido'
import type { Usuario } from '../domain/usuario'

export interface RepositorioDeUsuarios {
  buscarOuCriar(dados: { googleId: string; email: string; apelido: Apelido }): Promise<Usuario>
  /** Devolve false se o apelido já estiver em uso. */
  salvarApelido(id: string, apelido: Apelido): Promise<boolean>
  /** Apaga também sessões, provas, respostas, favoritas e o acesso de admin (LGPD). */
  excluir(id: string): Promise<void>
}

export interface RepositorioDeSessoes {
  criar(token: string, usuarioId: string, duracaoMs: number): Promise<void>
  buscarUsuario(token: string): Promise<Usuario | null>
  encerrar(token: string): Promise<void>
  /** De todos os usuários. */
  apagarVencidas(): Promise<void>
}

export interface ProvedorDeLogin {
  urlDeLogin(dados: { estado: string; desafio: string; retorno: string }): string
  /** Troca o código recebido no retorno pela identidade da pessoa. O nome serve só para sugerir o apelido. */
  buscarPerfil(dados: { codigo: string; verificador: string; retorno: string }): Promise<{
    googleId: string
    email: string
    nome?: string
  }>
}
