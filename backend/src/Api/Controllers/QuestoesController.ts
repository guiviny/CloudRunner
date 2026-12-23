import { Authorize, FromBody, FromQuery, FromRoute, HttpDelete, HttpGet, HttpPost, HttpPut, Route } from '#Api/Mvc/Atributos'
import { ControllerBase } from '#Api/Mvc/ControllerBase'
import { IdRequest } from '#Api/Requests/CamposComuns'
import { ListarQuestoesRequest, SalvarQuestaoRequest } from '#Api/Requests/QuestaoRequests'
import type { QuestaoService } from '#Application/Services/QuestaoService'

@Route('/admin/questoes')
@Authorize('Admin')
export class QuestoesController extends ControllerBase {
  constructor(private readonly questoes: QuestaoService) {
    super()
  }

  @HttpGet('/', FromQuery(ListarQuestoesRequest))
  async listar({ pagina, topico }: ListarQuestoesRequest) {
    return this.ok(await this.questoes.listar(pagina, topico))
  }

  @HttpPost('/', FromBody(SalvarQuestaoRequest))
  async criar(dados: SalvarQuestaoRequest) {
    return this.criado({ id: await this.questoes.criar(dados) })
  }

  /** O corpo é o próprio arquivo CSV (content-type: text/csv). */
  @HttpPost('/importar')
  async importar() {
    return this.criado({ importadas: await this.questoes.importarCsv(await this.contexto.req.text()) })
  }

  /** Editar gera uma nova versão, por isso a resposta traz o novo id. */
  @HttpPut('/:id', FromRoute(IdRequest), FromBody(SalvarQuestaoRequest))
  async editar({ id }: IdRequest, dados: SalvarQuestaoRequest) {
    return this.ok({ id: await this.questoes.editar(id, dados) })
  }

  @HttpDelete('/:id', FromRoute(IdRequest))
  async excluir({ id }: IdRequest) {
    await this.questoes.excluir(id)
    return this.semConteudo()
  }
}
