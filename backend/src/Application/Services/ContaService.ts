import { tokenAleatorio, desafioPkce } from '#Application/Common/Tokens'
import type { ILoginProvider } from '#Application/Interfaces/ILoginProvider'
import { Usuario } from '#Domain/Entities/Usuario'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'
import type { ISessaoRepository } from '#Domain/Interfaces/ISessaoRepository'
import type { IUsuarioRepository } from '#Domain/Interfaces/IUsuarioRepository'

export const DURACAO_SESSAO_MS = 7 * 24 * 60 * 60_000

export class ContaService {
  constructor(
    private readonly usuarios: IUsuarioRepository,
    private readonly sessoes: ISessaoRepository,
    private readonly login: ILoginProvider,
  ) {}

  async prepararLogin(retorno: string) {
    const estado = tokenAleatorio()
    const verificador = tokenAleatorio()
    const url = this.login.urlDeLogin({ estado, desafio: await desafioPkce(verificador), retorno })
    return { estado, verificador, url }
  }

  /** Conclui o login e devolve o token da nova sessão. */
  async entrar(codigo: string, verificador: string, retorno: string, agora = Date.now()): Promise<string> {
    const { googleId, email, nome } = await this.login.identificar({ codigo, verificador, retorno })
    const usuario = await this.usuarios.buscarOuCriar(googleId, email.toLowerCase(), Usuario.gerarApelido(), agora)
    if (nome && usuario.temApelidoProvisorio) await this.usarNomeComoApelido(usuario, nome)
    const token = tokenAleatorio()
    await this.sessoes.criar(token, usuario.id, agora + DURACAO_SESSAO_MS, agora)
    return token
  }

  /** Tenta as sugestões em ordem, porque o apelido não se repete. Se nenhuma servir, fica o provisório. */
  private async usarNomeComoApelido(usuario: Usuario, nome: string) {
    for (const sugestao of Usuario.sugerirApelidos(nome))
      if (await this.usuarios.mudarApelido(usuario.id, sugestao)) return
  }

  usuarioDaSessao(token: string, agora = Date.now()) {
    return this.sessoes.buscarUsuario(token, agora)
  }

  sair(token: string) {
    return this.sessoes.encerrar(token)
  }

  async mudarApelido(usuario: Usuario, apelido: string) {
    usuario.mudarApelido(apelido)
    if (!(await this.usuarios.mudarApelido(usuario.id, usuario.apelido)))
      throw new ErroDeNegocio('conflito', 'Este apelido já está em uso')
    return usuario.apelido
  }

  /** Apaga também sessões, provas e o acesso de admin (LGPD). */
  excluir(usuario: Usuario) {
    return this.usuarios.excluir(usuario.id)
  }
}
