import { createRoute, z } from '@hono/zod-openapi'
import { COM_LOGIN, corpoJson, criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { IdSchema } from '../../../shared/api/schemas'
import { exigirAdmin } from '../../equipe/api/acesso'
import { cadastrarQuestao, desativarQuestao, editarQuestao, importarQuestoes, listarQuestoes } from '../application/questoes'
import {
  FiltroDeQuestoesSchema,
  ImportacaoSchema,
  PaginaDeQuestoesSchema,
  QuestaoSalvaSchema,
  SalvarQuestaoSchema,
} from './schemas'

const soAdmin = { tags: ['Questoes'], security: COM_LOGIN, middleware: exigirAdmin }

const listar = createRoute({
  ...soAdmin,
  method: 'get',
  path: '/',
  summary: 'Lista as questões ativas, 20 por página, com gabarito',
  request: { query: FiltroDeQuestoesSchema },
  responses: { 200: respostaJson(PaginaDeQuestoesSchema), ...respostasDeErro(400, 401, 403) },
})

const criar = createRoute({
  ...soAdmin,
  method: 'post',
  path: '/',
  summary: 'Cadastra uma questão',
  request: { body: corpoJson(SalvarQuestaoSchema) },
  responses: { 201: respostaJson(QuestaoSalvaSchema, 'Criado'), ...respostasDeErro(400, 401, 403) },
})

const importar = createRoute({
  ...soAdmin,
  method: 'post',
  path: '/importar',
  summary: 'Importa questões de um arquivo CSV: tudo ou nada',
  request: { body: { required: true, content: { 'text/csv': { schema: z.string() } } } },
  responses: { 201: respostaJson(ImportacaoSchema, 'Criado'), ...respostasDeErro(400, 401, 403) },
})

const editar = createRoute({
  ...soAdmin,
  method: 'put',
  path: '/{id}',
  summary: 'Edita a questão, que passa a ter um novo id',
  request: { params: IdSchema, body: corpoJson(SalvarQuestaoSchema) },
  responses: { 200: respostaJson(QuestaoSalvaSchema), ...respostasDeErro(400, 401, 403, 404) },
})

const excluir = createRoute({
  ...soAdmin,
  method: 'delete',
  path: '/{id}',
  summary: 'Desativa a questão',
  request: { params: IdSchema },
  responses: { 204: { description: 'Questão desativada' }, ...respostasDeErro(400, 401, 403, 404) },
})

export const questoes = criarRouter()
  .openapi(listar, async c => c.json(await listarQuestoes(c.var.deps, c.req.valid('query')), 200))
  .openapi(criar, async c =>
    c.json({ id: await cadastrarQuestao(c.var.deps, c.req.valid('json'), c.var.usuario.id) }, 201),
  )
  .openapi(importar, async c =>
    c.json({ importadas: await importarQuestoes(c.var.deps, await c.req.text(), c.var.usuario.id) }, 201),
  )
  .openapi(editar, async c => {
    const { id } = c.req.valid('param')
    return c.json({ id: await editarQuestao(c.var.deps, id, c.req.valid('json'), c.var.usuario.id) }, 200)
  })
  .openapi(excluir, async c => {
    await desativarQuestao(c.var.deps, c.req.valid('param').id)
    return c.body(null, 204)
  })
