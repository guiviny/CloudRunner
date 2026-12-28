import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { DURACAO_DA_SESSAO_MS } from '../application/login'
import { COOKIE_DE_SESSAO } from './openapi'

export const opcoesDoCookie = (c: Context) =>
  ({ httpOnly: true, sameSite: 'Lax', secure: new URL(c.req.url).protocol === 'https:' }) as const

export const lerCookieDeSessao = (c: Context) => getCookie(c, COOKIE_DE_SESSAO)

export const gravarCookieDeSessao = (c: Context, token: string) =>
  setCookie(c, COOKIE_DE_SESSAO, token, { ...opcoesDoCookie(c), path: '/', maxAge: DURACAO_DA_SESSAO_MS / 1000 })

export const apagarCookieDeSessao = (c: Context) => deleteCookie(c, COOKIE_DE_SESSAO, { path: '/' })
