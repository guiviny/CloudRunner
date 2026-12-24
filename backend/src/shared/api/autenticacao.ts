import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import type { Dependencias } from '../../dependencias'
import { buscarUsuarioLogado } from '../application/login'
import { ErroDeNegocio } from '../domain/erros'
import type { Usuario } from '../domain/usuario'
import type { Ambiente } from './ambiente'
import { lerCookieDeSessao } from './cookies'

type Com<U> = { Bindings: Ambiente['Bindings']; Variables: Ambiente['Variables'] & { usuario: U } }

async function usuarioAtual(c: Context, deps: Dependencias) {
  const token = lerCookieDeSessao(c)
  return token ? buscarUsuarioLogado(deps, token) : null
}

/** Aceita qualquer pessoa, mas identifica quem estiver logado. */
export const loginOpcional = createMiddleware<Com<Usuario | null>>(async (c, next) => {
  c.set('usuario', await usuarioAtual(c, c.var.deps))
  await next()
})

/** Exige login e, se houver, uma regra extra, que fica no módulo a que pertence. */
export const exigir = (conferir?: (deps: Dependencias, usuario: Usuario) => Promise<void> | void) =>
  createMiddleware<Com<Usuario>>(async (c, next) => {
    const usuario = await usuarioAtual(c, c.var.deps)
    if (!usuario) throw new ErroDeNegocio('nao_autenticado', 'Entre na sua conta para continuar')
    await conferir?.(c.var.deps, usuario)
    c.set('usuario', usuario)
    await next()
  })

export const exigirLogin = exigir()
