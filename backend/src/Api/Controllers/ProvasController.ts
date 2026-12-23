import { Hono } from 'hono'
import type { Ambiente } from '#Api/Common/Ambiente'
import { validar } from '#Api/Common/Validacao'
import { loginOpcional } from '#Api/Middlewares/AutenticacaoMiddleware'
import { IniciarProvaRequest, FinalizarProvaRequest } from '#Api/Requests/ProvaRequests'

export const ProvasController = new Hono<Ambiente>()
  .use(loginOpcional)
  .post('/', validar('json', IniciarProvaRequest), async c => {
    const { quantidade, topicos } = c.req.valid('json')
    return c.json(await c.var.servicos.provas.iniciar(c.var.usuario?.id ?? null, quantidade, topicos), 201)
  })
  .post('/:id/finalizar', validar('json', FinalizarProvaRequest), async c =>
    c.json(await c.var.servicos.provas.finalizar(c.req.param('id'), c.var.usuario?.id ?? null, c.req.valid('json').respostas)),
  )
