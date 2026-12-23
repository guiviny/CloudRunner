import { Hono } from 'hono'
import { z } from 'zod'
import type { AmbienteLogado } from './ambiente'
import { apagarSessao, exigirLogin } from './sessao'
import { validar } from './validar'

export const euRotas = new Hono<AmbienteLogado>()
  .use(exigirLogin)
  .get('/', c => {
    const { email, apelido } = c.var.usuario
    return c.json({ email, apelido, admin: c.var.casos.contas.ehAdmin(c.var.usuario) })
  })
  .patch('/', validar('json', z.object({ apelido: z.string() })), async c =>
    c.json({ apelido: await c.var.casos.contas.mudarApelido(c.var.usuario, c.req.valid('json').apelido) }),
  )
  .delete('/', async c => {
    await c.var.casos.contas.excluir(c.var.usuario)
    apagarSessao(c)
    return c.body(null, 204)
  })
  .get('/provas', async c => c.json({ provas: await c.var.casos.provas.historico(c.var.usuario.id) }))
