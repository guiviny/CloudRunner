import { createRoute } from '@hono/zod-openapi'
import { loginOpcional } from '../../../shared/api/autenticacao'
import { corpoJson, criarRouter, LOGIN_OPCIONAL, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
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
  security: LOGIN_OPCIONAL,
  middleware: loginOpcional,
  request: { body: corpoJson(ResponderQuestaoSchema) },
  responses: { 200: respostaJson(CorrecaoSchema), ...respostasDeErro(400, 404) },
})

export const estudo = criarRouter()
  .openapi(sortear, async c => {
    const { quantidade, topico } = c.req.valid('query')
    return c.json({ questoes: await sortearParaEstudo(c.var.deps, quantidade, topico) }, 200)
  })
  .openapi(responder, async c =>
    c.json(await responderQuestao(c.var.deps, c.req.valid('json'), c.var.usuario?.id ?? null), 200),
  )
