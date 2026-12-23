import { HttpGet, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import type { EstudoService } from '#Application/Services/EstudoService'

@Route('/topicos')
export class TopicosController extends ControllerBase {
  constructor(private readonly estudo: EstudoService) {
    super()
  }

  @HttpGet()
  async listar() {
    return this.ok({ topicos: await this.estudo.topicos() })
  }
}
