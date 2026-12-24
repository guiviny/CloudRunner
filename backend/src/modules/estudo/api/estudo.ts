import { createRoute } from '@hono/zod-openapi'
import { corpoJson, criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { responderQuestao, sortearParaEstudo } from '../application/estudo'
import { CorrecaoSchema, QuestoesSorteadasSchema, ResponderQuestaoSchema, SorteioSchema } from './schemas'

const sortear = createRoute({
  method: 'get',
  path: '/questoes',
  tags: ['Estudo'],
  summary: 'Sorteia questões para estudo, sem gabarito',
  request: { query: SorteioSchema },
  responses: { 200: respostaJson(QuestoesSorteadasSchema), ...respostasDeErro(400) },
})

const responder = createRoute({
  method: 'post',
  path: '/respostas',
  tags: ['Estudo'],
  summary: 'Corrige uma questão de estudo na hora',
  request: { body: corpoJson(ResponderQuestaoSchema) },
  responses: { 200: respostaJson(CorrecaoSchema), ...respostasDeErro(400, 404) },
})

export const estudo = criarRouter()
  .openapi(sortear, async c => {
    const { quantidade, topico } = c.req.valid('query')
    return c.json({ questoes: await sortearParaEstudo(c.var.deps, quantidade, topico) }, 200)
  })
  .openapi(responder, async c => c.json(await responderQuestao(c.var.deps, c.req.valid('json')), 200))
