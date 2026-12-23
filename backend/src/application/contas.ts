import { ErroDeNegocio } from '../domain/erros'
import type { ProvedorLogin, SessaoRepository, UsuarioRepository } from '../domain/portas'
import { apelidoInicial, validarApelido, type Usuario } from '../domain/usuario'

export const DURACAO_SESSAO_MS = 7 * 24 * 60 * 60_000

export class Contas {
  private readonly admins: Set<string>

  constructor(
    private readonly usuarios: UsuarioRepository,
    private readonly sessoes: SessaoRepository,
    private readonly login: ProvedorLogin,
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

function base64Url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

function tokenAleatorio() {
  return base64Url(crypto.getRandomValues(new Uint8Array(32)))
}

async function desafioPkce(verificador: string) {
  return base64Url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))))
}
