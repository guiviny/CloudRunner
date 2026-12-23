import { tokenAleatorio, desafioPkce } from '#Application/Common/Tokens'
import type { ILoginProvider } from '#Application/Interfaces/ILoginProvider'
import { type Usuario, validarApelido, apelidoInicial } from '#Domain/Entities/Usuario'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { ISessaoRepository } from '#Domain/Interfaces/ISessaoRepository'
import type { IUsuarioRepository } from '#Domain/Interfaces/IUsuarioRepository'

export const DURACAO_SESSAO_MS = 7 * 24 * 60 * 60_000

export class ContaService {
  private readonly admins: Set<string>

  constructor(
    private readonly usuarios: IUsuarioRepository,
    private readonly sessoes: ISessaoRepository,
    private readonly login: ILoginProvider,
    emailsAdmin: string,
  ) {
    this.admins = new Set(emailsAdmin.split(',').map(e => e.trim().toLowerCase()).filter(Boolean))
  }

  async prepararLogin(retorno: string) {
    const estado = tokenAleatorio()
    const verificador = tokenAleatorio()
    const url = this.login.urlDeLogin({ estado, desafio: await desafioPkce(verificador), retorno })
    return { estado, verificador, url }
  }

  /** Conclui o login e devolve o token da nova sessão. */
  async entrar(codigo: string, verificador: string, retorno: string, agora = Date.now()): Promise<string> {
    const { googleId, email } = await this.login.identificar({ codigo, verificador, retorno })
    const usuario = await this.usuarios.buscarOuCriar(googleId, email.toLowerCase(), apelidoInicial(), agora)
    const token = tokenAleatorio()
    await this.sessoes.criar(token, usuario.id, agora + DURACAO_SESSAO_MS, agora)
    return token
  }

  usuarioDaSessao(token: string, agora = Date.now()) {
    return this.sessoes.buscarUsuario(token, agora)
  }

  sair(token: string) {
    return this.sessoes.encerrar(token)
  }

  ehAdmin(usuario: Usuario) {
    return this.admins.has(usuario.email)
  }

  async mudarApelido(usuario: Usuario, apelido: string) {
    const novo = validarApelido(apelido)
    if (!(await this.usuarios.mudarApelido(usuario.id, novo)))
      throw new ErroDeNegocio('conflito', 'Este apelido já está em uso')
    return novo
  }

  /** Apaga também sessões e provas (LGPD). */
  excluir(usuario: Usuario) {
    return this.usuarios.excluir(usuario.id)
  }
}
