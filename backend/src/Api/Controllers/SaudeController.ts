import { EndpointSummary, HttpGet, Produces, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { SaudeResponse } from '#Api/Responses/SaudeResponses'

@Route('/saude')
export class SaudeController extends ControllerBase {
  @HttpGet()
  @EndpointSummary('Verifica se a API está no ar')
  @Produces(200, SaudeResponse)
  verificar() {
    return this.ok({ ok: true })
  }
}
