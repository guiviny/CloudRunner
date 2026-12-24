import { createRoute } from '@hono/zod-openapi'
import { COM_LOGIN, corpoJson, criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { IdSchema } from '../../../shared/api/schemas'
import { adicionarAdmin, listarEquipe, removerAdmin } from '../application/equipe'
import { exigirDono } from './acesso'
import { AdicionarAdminSchema, AdminSchema, EquipeSchema } from './schemas'

const soDono = { tags: ['Equipe'], security: COM_LOGIN, middleware: exigirDono }

const listar = createRoute({
  ...soDono,
  method: 'get',
  path: '/',
  summary: 'Lista os donos e os admins (só para donos)',
  responses: { 200: respostaJson(EquipeSchema), ...respostasDeErro(401, 403) },
})

const adicionar = createRoute({
  ...soDono,
  method: 'post',
  path: '/',
  summary: 'Adiciona um admin pelo e-mail Google, mesmo que ele nunca tenha entrado (só para donos)',
  request: { body: corpoJson(AdicionarAdminSchema) },
  responses: { 201: respostaJson(AdminSchema, 'Criado'), ...respostasDeErro(400, 401, 403, 409) },
})

const remover = createRoute({
  ...soDono,
  method: 'delete',
  path: '/{id}',
  summary: 'Remove um admin, que perde o acesso na hora (só para donos)',
  request: { params: IdSchema },
  responses: { 204: { description: 'Admin removido' }, ...respostasDeErro(400, 401, 403, 404) },
})

export const equipe = criarRouter()
  .openapi(listar, async c => c.json(await listarEquipe(c.var.deps), 200))
  .openapi(adicionar, async c => c.json(await adicionarAdmin(c.var.deps, c.req.valid('json').email), 201))
  .openapi(remover, async c => {
    await removerAdmin(c.var.deps, c.req.valid('param').id)
    return c.body(null, 204)
  })
