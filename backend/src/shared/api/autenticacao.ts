import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import type { Servicos } from '../../servicos'
import { ErroDeNegocio } from '../domain/erros'
import type { Usuario } from '../domain/usuario'
import type { Ambiente } from './ambiente'
import { lerCookieDeSessao } from './cookies'

type Com<U> = { Bindings: Ambiente['Bindings']; Variables: Ambiente['Variables'] & { usuario: U } }

async function usuarioAtual(c: Context, servicos: Servicos) {
  const token = lerCookieDeSessao(c)
  return token ? servicos.login.buscarUsuario(token) : null
}

/** Aceita qualquer pessoa, mas identifica quem estiver logado. */
export const loginOpcional = createMiddleware<Com<Usuario | null>>(async (c, next) => {
  c.set('usuario', await usuarioAtual(c, c.var.servicos))
  await next()
})

/** Exige login e, se houver, uma regra extra, que fica no módulo a que pertence. */
export const exigir = (conferir?: (servicos: Servicos, usuario: Usuario) => Promise<void> | void) =>
  createMiddleware<Com<Usuario>>(async (c, next) => {
    const usuario = await usuarioAtual(c, c.var.servicos)
    if (!usuario) throw new ErroDeNegocio('nao_autenticado', 'Entre na sua conta para continuar')
    await conferir?.(c.var.servicos, usuario)
    c.set('usuario', usuario)
    await next()
  })

export const exigirLogin = exigir()
