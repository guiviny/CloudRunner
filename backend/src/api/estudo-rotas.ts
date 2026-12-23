import { Hono } from 'hono'
import { z } from 'zod'
import type { Ambiente } from './ambiente'
import { alternativas, topicos, validar } from './validar'

const sorteio = z.object({
  quantidade: z.coerce.number().int(),
  // ?topico=EC2&topico=S3
  topico: z.preprocess(v => (v === undefined ? [] : Array.isArray(v) ? v : [v]), topicos),
})
const resposta = z.object({ questaoId: z.number().int().positive(), alternativas })

export const estudoRotas = new Hono<Ambiente>()
  .get('/questoes', validar('query', sorteio), async c => {
    const { quantidade, topico } = c.req.valid('query')
    return c.json({ questoes: await c.var.casos.estudo.sortear(quantidade, topico) })
  })
  .post('/respostas', validar('json', resposta), async c => {
    const r = c.req.valid('json')
    return c.json(await c.var.casos.estudo.responder(r.questaoId, r.alternativas))
  })
