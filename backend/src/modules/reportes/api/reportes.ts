import { createRoute } from '@hono/zod-openapi'
import { exigirLogin } from '../../../shared/api/autenticacao'
import { limitarGravacoes } from '../../../shared/api/limite'
import { COM_LOGIN, corpoJson, criarRouter, emOrdem, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { IdSchema } from '../../../shared/api/schemas'
import { exigirAdmin } from '../../equipe/api/acesso'
import { EncerrarReportesSchema, FiltroDeReportesSchema, PaginaDeReportesSchema, ReportarSchema } from './schemas'

const soAdmin = { tags: ['Reportes'], security: COM_LOGIN, middleware: exigirAdmin }

const reportar = createRoute({
  method: 'put',
  path: '/{id}',
  tags: ['Reportes'],
  summary: 'Reporta um problema na questão; repetir substitui o reporte anterior',
  security: COM_LOGIN,
  middleware: emOrdem(exigirLogin, limitarGravacoes),
  request: { params: IdSchema, body: corpoJson(ReportarSchema) },
  responses: { 204: { description: 'Reporte enviado' }, ...respostasDeErro(400, 401, 404, 409, 429) },
})

const listar = createRoute({
  ...soAdmin,
  method: 'get',
  path: '/',
  summary: 'Lista as questões com reportes abertos, 20 por página, das mais reportadas para as menos',
  request: { query: FiltroDeReportesSchema },
  responses: { 200: respostaJson(PaginaDeReportesSchema), ...respostasDeErro(400, 401, 403) },
})

const encerrar = createRoute({
  ...soAdmin,
  method: 'post',
  path: '/encerrar',
  summary: 'Encerra os reportes, sem mexer na questão',
  request: { body: corpoJson(EncerrarReportesSchema) },
  responses: { 204: { description: 'Reportes encerrados' }, ...respostasDeErro(400, 401, 403) },
})

export const reportes = criarRouter().openapi(reportar, async c => {
  await c.var.servicos.reportes.reportar(c.var.usuario.id, c.req.valid('param').id, c.req.valid('json'))
  return c.body(null, 204)
})

export const reportesDoAdmin = criarRouter()
  .openapi(listar, async c => c.json(await c.var.servicos.reportes.listar(c.req.valid('query').pagina), 200))
  .openapi(encerrar, async c => {
    await c.var.servicos.reportes.encerrar(c.req.valid('json').reportes)
    return c.body(null, 204)
  })
