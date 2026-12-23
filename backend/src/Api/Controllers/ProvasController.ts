import { AllowAnonymous, EndpointSummary, FromBody, FromRoute, HttpPost, Produces, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { FinalizarProvaRequest, IniciarProvaRequest, ProvaIdRequest } from '#Api/Requests/ProvaRequests'
import { ProvaIniciadaResponse, ResultadoResponse } from '#Api/Responses/ProvaResponses'
import type { ProvaService } from '#Application/Services/ProvaService'

@Route('/provas')
@AllowAnonymous()
export class ProvasController extends ControllerBase {
  constructor(private readonly provas: ProvaService) {
    super()
  }

  @HttpPost('/', FromBody(IniciarProvaRequest))
  @EndpointSummary('Inicia uma prova; só pontua no ranking se feita com login')
  @Produces(201, ProvaIniciadaResponse)
  @Produces(404)
  async iniciar({ quantidade, topicos }: IniciarProvaRequest) {
    return this.criado(await this.provas.iniciar(this.usuarioOpcional?.id ?? null, quantidade, topicos))
  }

  @HttpPost('/:id/finalizar', FromRoute(ProvaIdRequest), FromBody(FinalizarProvaRequest))
  @EndpointSummary('Corrige a prova; cada prova aceita um único envio')
  @Produces(200, ResultadoResponse)
  @Produces(404)
  @Produces(409)
  async finalizar({ id }: ProvaIdRequest, { respostas }: FinalizarProvaRequest) {
    return this.ok(await this.provas.finalizar(id, this.usuarioOpcional?.id ?? null, respostas))
  }
}
