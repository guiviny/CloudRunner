import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { DURACAO_SESSAO_MS } from '#Application/Services/ContaService'

export const COOKIE_DE_SESSAO = 'sessao'

export const opcoesCookie = (c: Context) =>
  ({ httpOnly: true, sameSite: 'Lax', secure: new URL(c.req.url).protocol === 'https:' }) as const

export const lerSessao = (c: Context) => getCookie(c, COOKIE_DE_SESSAO)
export const gravarSessao = (c: Context, token: string) =>
  setCookie(c, COOKIE_DE_SESSAO, token, { ...opcoesCookie(c), path: '/', maxAge: DURACAO_SESSAO_MS / 1000 })
export const apagarSessao = (c: Context) => deleteCookie(c, COOKIE_DE_SESSAO, { path: '/' })
