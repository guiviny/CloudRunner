import { Hono } from 'hono'
import type { Ambiente } from '#Api/Common/Ambiente'
import { validar } from '#Api/Common/Validacao'
import { SortearQuestoesRequest, ResponderQuestaoRequest } from '#Api/Requests/EstudoRequests'

export const EstudoController = new Hono<Ambiente>()
  .get('/questoes', validar('query', SortearQuestoesRequest), async c => {
    const { quantidade, topico } = c.req.valid('query')
    return c.json({ questoes: await c.var.servicos.estudo.sortear(quantidade, topico) })
  })
  .post('/respostas', validar('json', ResponderQuestaoRequest), async c => {
    const r = c.req.valid('json')
    return c.json(await c.var.servicos.estudo.responder(r.questaoId, r.alternativas))
  })
