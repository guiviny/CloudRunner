import { Hono } from 'hono'
import type { Ambiente } from '#Api/Common/Ambiente'

export const TopicosController = new Hono<Ambiente>().get('/', async c =>
  c.json({ topicos: await c.var.servicos.estudo.topicos() }),
)
