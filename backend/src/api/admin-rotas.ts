import { Hono } from 'hono'
import { z } from 'zod'
import type { AmbienteLogado } from './ambiente'
import { exigirAdmin, exigirLogin } from './sessao'
import { idNumerico, validar } from './validar'

const pagina = z.object({ pagina: z.coerce.number().int().positive().default(1), topico: z.string().optional() })
const questao = z.object({
  topico: z.string().max(100),
  enunciado: z.string().max(5000),
  alternativas: z.array(z.object({ texto: z.string().max(1000), correta: z.boolean() })),
  explicacao: z.string().max(5000).optional(),
})

export const adminRotas = new Hono<AmbienteLogado>()
  .use(exigirLogin, exigirAdmin)
  .get('/questoes', validar('query', pagina), async c => {
    const { pagina, topico } = c.req.valid('query')
    return c.json(await c.var.casos.admin.listar(pagina, topico))
  })
  .post('/questoes', validar('json', questao), async c =>
    c.json({ id: await c.var.casos.admin.criar(c.req.valid('json')) }, 201),
  )
  // O corpo é o próprio arquivo CSV (content-type: text/csv)
  .post('/questoes/importar', async c =>
    c.json({ importadas: await c.var.casos.admin.importarCsv(await c.req.text()) }, 201),
  )
  // Editar gera uma nova versão, por isso a resposta traz o novo id
  .put('/questoes/:id', validar('param', idNumerico), validar('json', questao), async c =>
    c.json({ id: await c.var.casos.admin.editar(c.req.valid('param').id, c.req.valid('json')) }),
  )
  .delete('/questoes/:id', validar('param', idNumerico), async c => {
    await c.var.casos.admin.excluir(c.req.valid('param').id)
    return c.body(null, 204)
  })
