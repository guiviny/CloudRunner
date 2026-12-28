import { createRoute, z } from '@hono/zod-openapi'
import { ErroDeNegocio } from '../../../shared/domain/erros'
import { COM_LOGIN, corpoJson, criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { IdSchema } from '../../../shared/api/schemas'
import { exigirAdmin } from '../../equipe/api/acesso'
import { questoesDoCsv } from '../application/csv'
import {
  FiltroDeQuestoesSchema,
  ImportacaoSchema,
  ImportarQuestoesSchema,
  PaginaDeQuestoesSchema,
  QuestaoSalvaSchema,
  SalvarQuestaoSchema,
  TopicosPermitidosSchema,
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

const listarTopicos = createRoute({
  ...soAdmin,
  method: 'get',
  path: '/topicos',
  summary: 'Lista os tópicos que uma questão pode ter, mesmo os que ainda não têm questões',
  responses: { 200: respostaJson(TopicosPermitidosSchema), ...respostasDeErro(401, 403) },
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
  summary: 'Importa questões de um arquivo CSV ou JSON: tudo ou nada',
  // Sem required: com ele, o CSV também passaria pela validação do JSON
  request: { body: { content: { 'text/csv': { schema: z.string() }, 'application/json': { schema: ImportarQuestoesSchema } } } },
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

/** [2, 'alternativas', 0, 'texto'] vira "questão 3: alternativas 1 texto: ...", como nos erros do CSV. */
function problemaNoJson({ path, message }: z.core.$ZodIssue) {
  const [indice, ...campo] = path
  if (typeof indice !== 'number') return 'o arquivo deve ser uma lista de questões, entre [ e ]'
  const onde = campo.map(p => (typeof p === 'number' ? p + 1 : String(p))).join(' ')
  return `questão ${indice + 1}: ${onde ? `${onde}: ` : ''}${message}`
}

export const questoes = criarRouter()
  .openapi(listar, async c => c.json(await c.var.servicos.questoes.listar(c.req.valid('query')), 200))
  .openapi(listarTopicos, c => c.json({ topicos: c.var.servicos.questoes.listarTopicosPermitidos() }, 200))
  .openapi(criar, async c =>
    c.json({ id: await c.var.servicos.questoes.cadastrar(c.req.valid('json'), c.var.usuario.id) }, 201),
  )
  .openapi(
    importar,
    async c => {
      const json = c.req.valid('json')
      const dados = Array.isArray(json) ? json : questoesDoCsv(await c.req.text())
      return c.json({ importadas: await c.var.servicos.questoes.importar(dados, c.var.usuario.id) }, 201)
    },
    r => {
      if (!r.success) throw new ErroDeNegocio('invalido', 'Arquivo inválido', r.error.issues.map(problemaNoJson))
    },
  )
  .openapi(editar, async c => {
    const { id } = c.req.valid('param')
    return c.json({ id: await c.var.servicos.questoes.editar(id, c.req.valid('json'), c.var.usuario.id) }, 200)
  })
  .openapi(excluir, async c => {
    await c.var.servicos.questoes.desativar(c.req.valid('param').id)
    return c.body(null, 204)
  })
