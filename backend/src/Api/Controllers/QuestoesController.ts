import { Hono } from 'hono'
import type { AmbienteLogado } from '#Api/Common/Ambiente'
import { validar } from '#Api/Common/Validacao'
import { exigirLogin, exigirAdmin } from '#Api/Middlewares/AutenticacaoMiddleware'
import { IdRequest } from '#Api/Requests/CamposComuns'
import { ListarQuestoesRequest, SalvarQuestaoRequest } from '#Api/Requests/QuestaoRequests'

export const QuestoesController = new Hono<AmbienteLogado>()
  .use(exigirLogin, exigirAdmin)
  .get('/', validar('query', ListarQuestoesRequest), async c => {
    const { pagina, topico } = c.req.valid('query')
    return c.json(await c.var.servicos.questoes.listar(pagina, topico))
  })
  .post('/', validar('json', SalvarQuestaoRequest), async c =>
    c.json({ id: await c.var.servicos.questoes.criar(c.req.valid('json')) }, 201),
  )
  // O corpo é o próprio arquivo CSV (content-type: text/csv)
  .post('/importar', async c =>
    c.json({ importadas: await c.var.servicos.questoes.importarCsv(await c.req.text()) }, 201),
  )
  // Editar gera uma nova versão, por isso a resposta traz o novo id
  .put('/:id', validar('param', IdRequest), validar('json', SalvarQuestaoRequest), async c =>
    c.json({ id: await c.var.servicos.questoes.editar(c.req.valid('param').id, c.req.valid('json')) }),
  )
  .delete('/:id', validar('param', IdRequest), async c => {
    await c.var.servicos.questoes.excluir(c.req.valid('param').id)
    return c.body(null, 204)
  })
