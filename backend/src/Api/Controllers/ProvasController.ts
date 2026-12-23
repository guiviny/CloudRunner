import { AllowAnonymous, FromBody, FromRoute, HttpPost, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { FinalizarProvaRequest, IniciarProvaRequest, ProvaIdRequest } from '#Api/Requests/ProvaRequests'
import type { ProvaService } from '#Application/Services/ProvaService'

@Route('/provas')
@AllowAnonymous()
export class ProvasController extends ControllerBase {
  constructor(private readonly provas: ProvaService) {
    super()
  }

  @HttpPost('/', FromBody(IniciarProvaRequest))
  async iniciar({ quantidade, topicos }: IniciarProvaRequest) {
    return this.criado(await this.provas.iniciar(this.usuarioOpcional?.id ?? null, quantidade, topicos))
  }

  @HttpPost('/:id/finalizar', FromRoute(ProvaIdRequest), FromBody(FinalizarProvaRequest))
  async finalizar({ id }: ProvaIdRequest, { respostas }: FinalizarProvaRequest) {
    return this.ok(await this.provas.finalizar(id, this.usuarioOpcional?.id ?? null, respostas))
  }
}
