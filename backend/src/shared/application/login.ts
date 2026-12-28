import { Apelido } from '../domain/apelido'
import type { Usuario } from '../domain/usuario'
import type { ProvedorDeLogin, RepositorioDeSessoes, RepositorioDeUsuarios } from './portas'
import { desafioPkce, tokenAleatorio } from './tokens'

export const DURACAO_DA_SESSAO_MS = 7 * 24 * 60 * 60_000

export class ServicoDeLogin {
  constructor(
    private readonly provedor: ProvedorDeLogin,
    private readonly usuarios: RepositorioDeUsuarios,
    private readonly sessoes: RepositorioDeSessoes,
  ) {}

  async preparar(retorno: string) {
    const estado = tokenAleatorio()
    const verificador = tokenAleatorio()
    const url = this.provedor.urlDeLogin({ estado, desafio: await desafioPkce(verificador), retorno })
    return { estado, verificador, url }
  }

  /** Conclui o login e devolve o token da nova sessão. */
  async concluir(dados: { codigo: string; verificador: string; retorno: string }): Promise<string> {
    const { googleId, email, nome } = await this.provedor.buscarPerfil(dados)
    const usuario = await this.usuarios.buscarOuCriar({
      googleId,
      email: email.toLowerCase(),
      apelido: Apelido.provisorio(),
    })
    if (nome && Apelido.ehProvisorio(usuario.apelido)) await this.usarNomeComoApelido(usuario.id, nome)
    const token = tokenAleatorio()
    await this.sessoes.criar(token, usuario.id, DURACAO_DA_SESSAO_MS)
    return token
  }

  buscarUsuario(token: string): Promise<Usuario | null> {
    return this.sessoes.buscarUsuario(token)
  }

  encerrarSessao(token: string): Promise<void> {
    return this.sessoes.encerrar(token)
  }

  /** O login já apaga as da própria pessoa; estas são as de quem não voltou. */
  apagarSessoesVencidas(): Promise<void> {
    return this.sessoes.apagarVencidas()
  }

  /** Tenta as sugestões em ordem, porque o apelido não se repete. Se nenhuma servir, fica o provisório. */
  private async usarNomeComoApelido(usuarioId: string, nome: string): Promise<void> {
    for (const sugestao of Apelido.sugerir(nome)) if (await this.usuarios.salvarApelido(usuarioId, sugestao)) return
  }
}
