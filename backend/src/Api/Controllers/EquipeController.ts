import {
  Authorize,
  EndpointSummary,
  FromBody,
  FromRoute,
  HttpDelete,
  HttpGet,
  HttpPost,
  Produces,
  Route,
} from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { IdRequest } from '#Api/Requests/CamposComuns'
import { AdicionarAdminRequest } from '#Api/Requests/EquipeRequests'
import { AdminResponse, EquipeResponse } from '#Api/Responses/EquipeResponses'
import type { EquipeService } from '#Application/Services/EquipeService'

@Route('/admin/equipe')
@Authorize('Dono')
export class EquipeController extends ControllerBase {
  constructor(private readonly equipe: EquipeService) {
    super()
  }

  @HttpGet()
  @EndpointSummary('Lista os donos e os admins (só para donos)')
  @Produces(200, EquipeResponse)
  async listar() {
    return this.ok(await this.equipe.listar())
  }

  @HttpPost('/', FromBody(AdicionarAdminRequest))
  @EndpointSummary('Adiciona um admin pelo e-mail Google, mesmo que ele nunca tenha entrado (só para donos)')
  @Produces(201, AdminResponse)
  @Produces(409)
  async adicionar({ email }: AdicionarAdminRequest) {
    return this.criado(await this.equipe.adicionar(email))
  }

  @HttpDelete('/:id', FromRoute(IdRequest))
  @EndpointSummary('Remove um admin, que perde o acesso na hora (só para donos)')
  @Produces(204)
  @Produces(404)
  async remover({ id }: IdRequest) {
    await this.equipe.remover(id)
    return this.semConteudo()
  }
}
