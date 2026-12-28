import { createRoute } from '@hono/zod-openapi'
import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { ErroDeNegocio } from '../domain/erros'
import type { Ambiente } from './ambiente'
import { apagarCookieDeSessao, gravarCookieDeSessao, lerCookieDeSessao, opcoesDoCookie } from './cookies'
import { criarRouter } from './openapi'

const COOKIE_DE_LOGIN = 'login'
const CAMINHO = '/api/auth'
const paginaDoSite = (c: Context<Ambiente>, caminho: string) => `${c.env.URL_DO_SITE ?? ''}${caminho}`
/** O login é aberto como página: um erro em JSON apareceria cru na tela. */
export const ehPaginaDeLogin = (c: Context) => c.req.method === 'GET' && c.req.path.startsWith(`${CAMINHO}/google`)

/** Volta ao site, que mostra a mensagem. */
export function falhaNoLogin(e: Error, c: Context<Ambiente>) {
  if (!(e instanceof ErroDeNegocio)) console.error(e)
  const motivo = e instanceof ErroDeNegocio && e.codigo === 'muitos_pedidos' ? 'limite' : 'falhou'
  return c.redirect(paginaDoSite(c, `/?login=${motivo}`))
}

const urlDeRetorno = (c: Context) => `${new URL(c.req.url).origin}${CAMINHO}/google/retorno`

const entrarComGoogle = createRoute({
  method: 'get',
  path: '/google',
  tags: ['Auth'],
  summary: 'Leva ao login do Google; abra como página, não com fetch',
  responses: { 302: { description: 'Redirecionamento' } },
})

const retornoDoGoogle = createRoute({
  method: 'get',
  path: '/google/retorno',
  tags: ['Auth'],
  summary: 'Recebe o retorno do Google; não é chamada pelo front',
  responses: { 302: { description: 'Redirecionamento; se falhar, para /?login=cancelado, falhou ou limite' } },
})

const sair = createRoute({
  method: 'post',
  path: '/sair',
  tags: ['Auth'],
  summary: 'Encerra a sessão',
  responses: { 204: { description: 'Sessão encerrada' } },
})

export const auth = criarRouter()
  .openapi(entrarComGoogle, async c => {
    const { estado, verificador, url } = await c.var.servicos.login.preparar(urlDeRetorno(c))
    setCookie(c, COOKIE_DE_LOGIN, `${estado}.${verificador}`, { ...opcoesDoCookie(c), path: CAMINHO, maxAge: 600 })
    return c.redirect(url)
  })
  .openapi(retornoDoGoogle, async c => {
    const [estado, verificador] = getCookie(c, COOKIE_DE_LOGIN)?.split('.') ?? []
    deleteCookie(c, COOKIE_DE_LOGIN, { path: CAMINHO })
    // O estado prova que este retorno pertence a um login iniciado neste navegador
    if (!estado || !verificador || c.req.query('state') !== estado)
      throw new ErroDeNegocio('nao_autenticado', 'Login expirado. Tente novamente')
    const codigo = c.req.query('code')
    if (!codigo) return c.redirect(paginaDoSite(c, '/?login=cancelado'))
    gravarCookieDeSessao(c, await c.var.servicos.login.concluir({ codigo, verificador, retorno: urlDeRetorno(c) }))
    return c.redirect(paginaDoSite(c, '/'))
  })
  .openapi(sair, async c => {
    const token = lerCookieDeSessao(c)
    if (token) await c.var.servicos.login.encerrarSessao(token)
    apagarCookieDeSessao(c)
    return c.body(null, 204)
  })
