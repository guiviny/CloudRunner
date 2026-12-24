import { createRoute } from '@hono/zod-openapi'
import { criarRouter, respostaJson } from '../../../shared/api/openapi'
import { listarTopicos } from '../application/questoes'
import { TopicosSchema } from './schemas'

const listar = createRoute({
  method: 'get',
  path: '/',
  tags: ['Topicos'],
  summary: 'Lista os tópicos com questões ativas',
  responses: { 200: respostaJson(TopicosSchema) },
})

export const topicos = criarRouter().openapi(listar, async c => c.json({ topicos: await listarTopicos(c.var.deps) }, 200))
