import {
  Authorize,
  Consumes,
  EndpointSummary,
  FromBody,
  FromQuery,
  FromRoute,
  HttpDelete,
  HttpGet,
  HttpPost,
  HttpPut,
  Produces,
  Route,
} from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { IdRequest } from '#Api/Requests/CamposComuns'
import { ListarQuestoesRequest, SalvarQuestaoRequest } from '#Api/Requests/QuestaoRequests'
import { ImportacaoResponse, PaginaDeQuestoesResponse, QuestaoSalvaResponse } from '#Api/Responses/QuestaoResponses'
import type { QuestaoService } from '#Application/Services/QuestaoService'

@Route('/admin/questoes')
@Authorize('Admin')
export class QuestoesController extends ControllerBase {
  constructor(private readonly questoes: QuestaoService) {
    super()
  }

  @HttpGet('/', FromQuery(ListarQuestoesRequest))
  @EndpointSummary('Lista as questões ativas, 20 por página, com gabarito')
  @Produces(200, PaginaDeQuestoesResponse)
  async listar({ pagina, topico }: ListarQuestoesRequest) {
    return this.ok(await this.questoes.listar(pagina, topico))
  }

  @HttpPost('/', FromBody(SalvarQuestaoRequest))
  @EndpointSummary('Cadastra uma questão')
  @Produces(201, QuestaoSalvaResponse)
  async criar(dados: SalvarQuestaoRequest) {
    return this.criado({ id: await this.questoes.criar(dados, this.usuario.id) })
  }

  /** O corpo é o próprio arquivo CSV (content-type: text/csv). */
  @HttpPost('/importar')
  @EndpointSummary('Importa questões de um arquivo CSV: tudo ou nada')
  @Produces(201, ImportacaoResponse)
  @Produces(400)
  @Consumes('text/csv')
  async importar() {
    return this.criado({ importadas: await this.questoes.importarCsv(await this.contexto.req.text(), this.usuario.id) })
  }

  /** Editar gera uma nova versão, por isso a resposta traz o novo id. */
  @HttpPut('/:id', FromRoute(IdRequest), FromBody(SalvarQuestaoRequest))
  @EndpointSummary('Edita a questão, que passa a ter um novo id')
  @Produces(200, QuestaoSalvaResponse)
  @Produces(404)
  async editar({ id }: IdRequest, dados: SalvarQuestaoRequest) {
    return this.ok({ id: await this.questoes.editar(id, dados, this.usuario.id) })
  }

  @HttpDelete('/:id', FromRoute(IdRequest))
  @EndpointSummary('Desativa a questão')
  @Produces(204)
  @Produces(404)
  async excluir({ id }: IdRequest) {
    await this.questoes.excluir(id)
    return this.semConteudo()
  }
}
