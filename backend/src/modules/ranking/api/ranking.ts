import { createRoute } from '@hono/zod-openapi'
import { guardarPorUmMinuto, recusarOutrosEnderecos } from '../../../shared/api/cache'
import { criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { RankingSchema } from './schemas'

const listar = createRoute({
  method: 'get',
  path: '/',
  tags: ['Ranking'],
  summary: 'Lista os 100 primeiros do ranking (cache de 1 minuto)',
  middleware: recusarOutrosEnderecos,
  responses: { 200: respostaJson(RankingSchema), ...respostasDeErro(400) },
})

export const ranking = criarRouter().openapi(listar, async c => {
  guardarPorUmMinuto(c)
  return c.json({ ranking: await c.var.servicos.ranking.listar() }, 200)
})
