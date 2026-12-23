import { EndpointSummary, HttpGet, Produces, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { RankingResponse } from '#Api/Responses/RankingResponses'
import type { ProvaService } from '#Application/Services/ProvaService'

@Route('/ranking')
export class RankingController extends ControllerBase {
  constructor(private readonly provas: ProvaService) {
    super()
  }

  @HttpGet()
  @EndpointSummary('Lista os 100 primeiros do ranking (cache de 1 minuto)')
  @Produces(200, RankingResponse)
  async listar() {
    this.contexto.header('cache-control', 'public, max-age=60')
    return this.ok({ ranking: await this.provas.ranking() })
  }
}
