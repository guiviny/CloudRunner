import { EndpointSummary, HttpGet, Produces, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { TopicosResponse } from '#Api/Responses/EstudoResponses'
import type { EstudoService } from '#Application/Services/EstudoService'

@Route('/topicos')
export class TopicosController extends ControllerBase {
  constructor(private readonly estudo: EstudoService) {
    super()
  }

  @HttpGet()
  @EndpointSummary('Lista os tópicos com questões ativas')
  @Produces(200, TopicosResponse)
  async listar() {
    return this.ok({ topicos: await this.estudo.topicos() })
  }
}
