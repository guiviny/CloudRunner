import { Hono } from 'hono'
import type { Ambiente } from '#Api/Common/Ambiente'

export const RankingController = new Hono<Ambiente>().get('/', async c => {
  c.header('cache-control', 'public, max-age=60')
  return c.json({ ranking: await c.var.servicos.provas.ranking() })
})
