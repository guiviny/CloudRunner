import { Hono } from 'hono'
import { z } from 'zod'
import { MAXIMO_QUESTOES } from '../domain/prova'
import type { Ambiente } from './ambiente'
import { loginOpcional } from './sessao'
import { alternativas, topicos, validar } from './validar'

const inicio = z.object({ quantidade: z.number().int(), topicos: topicos.default([]) })
const envio = z.object({
  respostas: z.array(z.object({ questaoId: z.number().int().positive(), alternativas })).max(MAXIMO_QUESTOES),
})

export const provaRotas = new Hono<Ambiente>()
  .use(loginOpcional)
  .post('/', validar('json', inicio), async c => {
    const { quantidade, topicos } = c.req.valid('json')
    return c.json(await c.var.casos.provas.iniciar(c.var.usuario?.id ?? null, quantidade, topicos), 201)
  })
  .post('/:id/finalizar', validar('json', envio), async c =>
    c.json(await c.var.casos.provas.finalizar(c.req.param('id'), c.var.usuario?.id ?? null, c.req.valid('json').respostas)),
  )
