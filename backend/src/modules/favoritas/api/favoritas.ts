import { createRoute } from '@hono/zod-openapi'
import { exigirLogin } from '../../../shared/api/autenticacao'
import { limitarGravacoes } from '../../../shared/api/limite'
import { COM_LOGIN, criarRouter, emOrdem, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { IdSchema } from '../../../shared/api/schemas'
import { FavoritasSchema } from './schemas'

const logado = { tags: ['Favoritas'], security: COM_LOGIN, middleware: exigirLogin }
const gravando = { ...logado, middleware: emOrdem(exigirLogin, limitarGravacoes) }

const listar = createRoute({
  ...logado,
  method: 'get',
  path: '/',
  summary: 'Lista as questões favoritas de quem está logado',
  responses: { 200: respostaJson(FavoritasSchema), ...respostasDeErro(401) },
})

const marcar = createRoute({
  ...gravando,
  method: 'put',
  path: '/{id}',
  summary: 'Marca uma questão como favorita; repetir não muda nada',
  request: { params: IdSchema },
  responses: { 204: { description: 'Questão marcada' }, ...respostasDeErro(400, 401, 404, 429) },
})

const desmarcar = createRoute({
  ...gravando,
  method: 'delete',
  path: '/{id}',
  summary: 'Tira uma questão das favoritas, mesmo que ela não estivesse lá',
  request: { params: IdSchema },
  responses: { 204: { description: 'Questão desmarcada' }, ...respostasDeErro(400, 401, 429) },
})

export const favoritas = criarRouter()
  .openapi(listar, async c => c.json({ questoes: await c.var.servicos.favoritas.listar(c.var.usuario.id) }, 200))
  .openapi(marcar, async c => {
    await c.var.servicos.favoritas.marcar(c.var.usuario.id, c.req.valid('param').id)
    return c.body(null, 204)
  })
  .openapi(desmarcar, async c => {
    await c.var.servicos.favoritas.desmarcar(c.var.usuario.id, c.req.valid('param').id)
    return c.body(null, 204)
  })
