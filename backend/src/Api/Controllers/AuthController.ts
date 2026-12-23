import { Hono } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import type { Ambiente } from '#Api/Common/Ambiente'
import { lerSessao, gravarSessao, apagarSessao, opcoesCookie } from '#Api/Common/CookieDeSessao'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

const COOKIE_LOGIN = 'login'
const CAMINHO = '/api/auth'
const retorno = (url: string) => `${new URL(url).origin}${CAMINHO}/google/retorno`

export const AuthController = new Hono<Ambiente>()
  .get('/google', async c => {
    const { estado, verificador, url } = await c.var.servicos.contas.prepararLogin(retorno(c.req.url))
    setCookie(c, COOKIE_LOGIN, `${estado}.${verificador}`, { ...opcoesCookie(c), path: CAMINHO, maxAge: 600 })
    return c.redirect(url)
  })
  .get('/google/retorno', async c => {
    const [estado, verificador] = getCookie(c, COOKIE_LOGIN)?.split('.') ?? []
    deleteCookie(c, COOKIE_LOGIN, { path: CAMINHO })
    // O estado prova que este retorno pertence a um login iniciado neste navegador
    if (!estado || !verificador || c.req.query('state') !== estado)
      throw new ErroDeNegocio('nao_autenticado', 'Login expirado. Tente novamente')
    const codigo = c.req.query('code')
    if (!codigo) return c.redirect('/?login=cancelado')
    gravarSessao(c, await c.var.servicos.contas.entrar(codigo, verificador, retorno(c.req.url)))
    return c.redirect('/')
  })
  .post('/sair', async c => {
    const token = lerSessao(c)
    if (token) await c.var.servicos.contas.sair(token)
    apagarSessao(c)
    return c.body(null, 204)
  })
