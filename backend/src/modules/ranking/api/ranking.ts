import { createRoute } from '@hono/zod-openapi'
import { criarRouter, respostaJson } from '../../../shared/api/openapi'
import { listarRanking } from '../application/ranking'
import { RankingSchema } from './schemas'

const listar = createRoute({
  method: 'get',
  path: '/',
  tags: ['Ranking'],
  summary: 'Lista os 100 primeiros do ranking (cache de 1 minuto)',
  responses: { 200: respostaJson(RankingSchema) },
})

export const ranking = criarRouter().openapi(listar, async c => {
  c.header('cache-control', 'public, max-age=60')
  return c.json({ ranking: await listarRanking(c.var.deps) }, 200)
})
