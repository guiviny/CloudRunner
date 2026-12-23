import { apagarSessao } from '#Api/Common/CookieDeSessao'
import {
  Authorize,
  EndpointSummary,
  FromBody,
  HttpDelete,
  HttpGet,
  HttpPatch,
  Produces,
  Route,
} from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { AtualizarApelidoRequest } from '#Api/Requests/ContaRequests'
import { ApelidoResponse, ContaResponse, HistoricoResponse } from '#Api/Responses/ContaResponses'
import type { ContaService } from '#Application/Services/ContaService'
import type { EquipeService } from '#Application/Services/EquipeService'
import type { ProvaService } from '#Application/Services/ProvaService'

@Route('/eu')
@Authorize()
export class ContaController extends ControllerBase {
  constructor(
    private readonly contas: ContaService,
    private readonly equipe: EquipeService,
    private readonly provas: ProvaService,
  ) {
    super()
  }

  @HttpGet()
  @EndpointSummary('Dados de quem está logado')
  @Produces(200, ContaResponse)
  async obter() {
    const { email, apelido } = this.usuario
    return this.ok({ email, apelido, admin: await this.equipe.ehAdmin(this.usuario), dono: this.equipe.ehDono(this.usuario) })
  }

  @HttpPatch('/', FromBody(AtualizarApelidoRequest))
  @EndpointSummary('Muda o apelido mostrado no ranking')
  @Produces(200, ApelidoResponse)
  @Produces(409)
  async atualizarApelido({ apelido }: AtualizarApelidoRequest) {
    return this.ok({ apelido: await this.contas.mudarApelido(this.usuario, apelido) })
  }

  @HttpDelete()
  @EndpointSummary('Exclui a conta, as sessões e as provas')
  @Produces(204)
  async excluir() {
    await this.contas.excluir(this.usuario)
    apagarSessao(this.contexto)
    return this.semConteudo()
  }

  @HttpGet('/provas')
  @EndpointSummary('Lista as últimas 50 provas finalizadas')
  @Produces(200, HistoricoResponse)
  async historico() {
    return this.ok({ provas: await this.provas.historico(this.usuario.id) })
  }
}
