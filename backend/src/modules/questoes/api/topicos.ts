import { createRoute } from '@hono/zod-openapi'
import { guardarPorUmMinuto, recusarOutrosEnderecos } from '../../../shared/api/cache'
import { criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { TopicosSchema } from './schemas'

const listar = createRoute({
  method: 'get',
  path: '/',
  tags: ['Topicos'],
  summary: 'Lista os tópicos com questões ativas (cache de 1 minuto)',
  middleware: recusarOutrosEnderecos,
  responses: { 200: respostaJson(TopicosSchema), ...respostasDeErro(400) },
})

export const topicos = criarRouter().openapi(listar, async c => {
  guardarPorUmMinuto(c)
  return c.json({ topicos: await c.var.servicos.questoes.listarTopicos() }, 200)
})
