import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import { DURACAO_SESSAO_MS } from '../application/contas'
import { ErroDeNegocio } from '../domain/erros'
import type { Ambiente, AmbienteLogado } from './ambiente'

const COOKIE = 'sessao'

export const opcoesCookie = (c: Context) =>
  ({ httpOnly: true, sameSite: 'Lax', secure: new URL(c.req.url).protocol === 'https:' }) as const

export const lerSessao = (c: Context) => getCookie(c, COOKIE)
export const gravarSessao = (c: Context, token: string) =>
  setCookie(c, COOKIE, token, { ...opcoesCookie(c), path: '/', maxAge: DURACAO_SESSAO_MS / 1000 })
export const apagarSessao = (c: Context) => deleteCookie(c, COOKIE, { path: '/' })

const usuarioAtual = async (c: Context<Ambiente>) => {
  const token = lerSessao(c)
  return token ? c.var.casos.contas.usuarioDaSessao(token) : null
}

export const loginOpcional = createMiddleware<Ambiente>(async (c, next) => {
  c.set('usuario', await usuarioAtual(c))
  await next()
})

export const exigirLogin = createMiddleware<AmbienteLogado>(async (c, next) => {
  const usuario = await usuarioAtual(c as unknown as Context<Ambiente>)
  if (!usuario) throw new ErroDeNegocio('nao_autenticado', 'Entre na sua conta para continuar')
  c.set('usuario', usuario)
  await next()
})

/** Use depois de exigirLogin. */
export const exigirAdmin = createMiddleware<AmbienteLogado>(async (c, next) => {
  if (!c.var.casos.contas.ehAdmin(c.var.usuario)) throw new ErroDeNegocio('proibido', 'Acesso restrito a administradores')
  await next()
})
