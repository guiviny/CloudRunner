import { FromBody, FromQuery, HttpGet, HttpPost, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { ResponderQuestaoRequest, SortearQuestoesRequest } from '#Api/Requests/EstudoRequests'
import type { EstudoService } from '#Application/Services/EstudoService'

@Route('/estudo')
export class EstudoController extends ControllerBase {
  constructor(private readonly estudo: EstudoService) {
    super()
  }

  @HttpGet('/questoes', FromQuery(SortearQuestoesRequest))
  async sortear(filtro: SortearQuestoesRequest) {
    return this.ok({ questoes: await this.estudo.sortear(filtro.quantidade, filtro.topico) })
  }

  @HttpPost('/respostas', FromBody(ResponderQuestaoRequest))
  async responder(resposta: ResponderQuestaoRequest) {
    return this.ok(await this.estudo.responder(resposta.questaoId, resposta.alternativas))
  }
}
