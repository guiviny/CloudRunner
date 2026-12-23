import { deleteCookie, getCookie, setCookie } from 'hono/cookie'
import { apagarSessao, gravarSessao, lerSessao, opcoesCookie } from '#Api/Common/CookieDeSessao'
import { EndpointSummary, HttpGet, HttpPost, Produces, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import type { ContaService } from '#Application/Services/ContaService'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

const COOKIE_LOGIN = 'login'
const CAMINHO = '/api/auth'

@Route('/auth')
export class AuthController extends ControllerBase {
  constructor(private readonly contas: ContaService) {
    super()
  }

  @HttpGet('/google')
  @EndpointSummary('Leva ao login do Google; abra como página, não com fetch')
  @Produces(302)
  async entrarComGoogle() {
    const { estado, verificador, url } = await this.contas.prepararLogin(this.urlDeRetorno)
    setCookie(this.contexto, COOKIE_LOGIN, `${estado}.${verificador}`, {
      ...opcoesCookie(this.contexto),
      path: CAMINHO,
      maxAge: 600,
    })
    return this.redirecionar(url)
  }

  @HttpGet('/google/retorno')
  @EndpointSummary('Recebe o retorno do Google; não é chamada pelo front')
  @Produces(302)
  @Produces(401)
  async retornoDoGoogle() {
    const { req } = this.contexto
    const [estado, verificador] = getCookie(this.contexto, COOKIE_LOGIN)?.split('.') ?? []
    deleteCookie(this.contexto, COOKIE_LOGIN, { path: CAMINHO })
    // O estado prova que este retorno pertence a um login iniciado neste navegador
    if (!estado || !verificador || req.query('state') !== estado)
      throw new ErroDeNegocio('nao_autenticado', 'Login expirado. Tente novamente')
    const codigo = req.query('code')
    if (!codigo) return this.redirecionar('/?login=cancelado')
    gravarSessao(this.contexto, await this.contas.entrar(codigo, verificador, this.urlDeRetorno))
    return this.redirecionar('/')
  }

  @HttpPost('/sair')
  @EndpointSummary('Encerra a sessão')
  @Produces(204)
  async sair() {
    const token = lerSessao(this.contexto)
    if (token) await this.contas.sair(token)
    apagarSessao(this.contexto)
    return this.semConteudo()
  }

  private get urlDeRetorno() {
    return `${new URL(this.contexto.req.url).origin}${CAMINHO}/google/retorno`
  }
}
