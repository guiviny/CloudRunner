import { EndpointSummary, FromBody, FromQuery, HttpGet, HttpPost, Produces, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { ResponderQuestaoRequest, SortearQuestoesRequest } from '#Api/Requests/EstudoRequests'
import { CorrecaoResponse, QuestoesSorteadasResponse } from '#Api/Responses/EstudoResponses'
import type { EstudoService } from '#Application/Services/EstudoService'

@Route('/estudo')
export class EstudoController extends ControllerBase {
  constructor(private readonly estudo: EstudoService) {
    super()
  }

  @HttpGet('/questoes', FromQuery(SortearQuestoesRequest))
  @EndpointSummary('Sorteia questões para estudo, sem gabarito')
  @Produces(200, QuestoesSorteadasResponse)
  async sortear(filtro: SortearQuestoesRequest) {
    return this.ok({ questoes: await this.estudo.sortear(filtro.quantidade, filtro.topico) })
  }

  @HttpPost('/respostas', FromBody(ResponderQuestaoRequest))
  @EndpointSummary('Corrige uma questão de estudo na hora')
  @Produces(200, CorrecaoResponse)
  @Produces(404)
  async responder(resposta: ResponderQuestaoRequest) {
    return this.ok(await this.estudo.responder(resposta.questaoId, resposta.alternativas))
  }
}
