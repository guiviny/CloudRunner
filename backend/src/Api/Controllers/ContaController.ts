import { Hono } from 'hono'
import type { AmbienteLogado } from '#Api/Common/Ambiente'
import { apagarSessao } from '#Api/Common/CookieDeSessao'
import { validar } from '#Api/Common/Validacao'
import { exigirLogin } from '#Api/Middlewares/AutenticacaoMiddleware'
import { AtualizarApelidoRequest } from '#Api/Requests/ContaRequests'

export const ContaController = new Hono<AmbienteLogado>()
  .use(exigirLogin)
  .get('/', c => {
    const { email, apelido } = c.var.usuario
    return c.json({ email, apelido, admin: c.var.servicos.contas.ehAdmin(c.var.usuario) })
  })
  .patch('/', validar('json', AtualizarApelidoRequest), async c =>
    c.json({ apelido: await c.var.servicos.contas.mudarApelido(c.var.usuario, c.req.valid('json').apelido) }),
  )
  .delete('/', async c => {
    await c.var.servicos.contas.excluir(c.var.usuario)
    apagarSessao(c)
    return c.body(null, 204)
  })
  .get('/provas', async c => c.json({ provas: await c.var.servicos.provas.historico(c.var.usuario.id) }))
