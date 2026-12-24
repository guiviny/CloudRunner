import { ehProvisorio, gerarApelidoProvisorio, sugerirApelidos } from '../domain/apelido'
import type { UsaLogin, UsaSessoes, UsaUsuarios } from './portas'
import { desafioPkce, tokenAleatorio } from './tokens'

export const DURACAO_DA_SESSAO_MS = 7 * 24 * 60 * 60_000

export async function prepararLogin({ login }: UsaLogin, retorno: string) {
  const estado = tokenAleatorio()
  const verificador = tokenAleatorio()
  const url = login.urlDeLogin({ estado, desafio: await desafioPkce(verificador), retorno })
  return { estado, verificador, url }
}

/** Conclui o login e devolve o token da nova sessão. */
export async function concluirLogin(
  deps: UsaLogin & UsaUsuarios & UsaSessoes,
  dados: { codigo: string; verificador: string; retorno: string },
): Promise<string> {
  const { googleId, email, nome } = await deps.login.buscarPerfil(dados)
  const usuario = await deps.usuarios.buscarOuCriar({
    googleId,
    email: email.toLowerCase(),
    apelido: gerarApelidoProvisorio(),
  })
  if (nome && ehProvisorio(usuario.apelido)) await usarNomeComoApelido(deps, usuario.id, nome)
  const token = tokenAleatorio()
  await deps.sessoes.criar(token, usuario.id, DURACAO_DA_SESSAO_MS)
  return token
}

/** Tenta as sugestões em ordem, porque o apelido não se repete. Se nenhuma servir, fica o provisório. */
async function usarNomeComoApelido({ usuarios }: UsaUsuarios, usuarioId: string, nome: string) {
  for (const sugestao of sugerirApelidos(nome)) if (await usuarios.salvarApelido(usuarioId, sugestao)) return
}

export const buscarUsuarioLogado = ({ sessoes }: UsaSessoes, token: string) => sessoes.buscarUsuario(token)

export const encerrarSessao = ({ sessoes }: UsaSessoes, token: string) => sessoes.encerrar(token)
