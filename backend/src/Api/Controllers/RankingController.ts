import { HttpGet, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import type { ProvaService } from '#Application/Services/ProvaService'

@Route('/ranking')
export class RankingController extends ControllerBase {
  constructor(private readonly provas: ProvaService) {
    super()
  }

  @HttpGet()
  async listar() {
    this.contexto.header('cache-control', 'public, max-age=60')
    return this.ok({ ranking: await this.provas.ranking() })
  }
}
