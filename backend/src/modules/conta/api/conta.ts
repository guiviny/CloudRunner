import { createRoute } from '@hono/zod-openapi'
import { exigirLogin } from '../../../shared/api/autenticacao'
import { apagarCookieDeSessao } from '../../../shared/api/cookies'
import { COM_LOGIN, corpoJson, criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { ApelidoSchema, AtualizarApelidoSchema, ContaSchema, HistoricoSchema } from './schemas'

const logado = { tags: ['Conta'], security: COM_LOGIN, middleware: exigirLogin }

const obter = createRoute({
  ...logado,
  method: 'get',
  path: '/',
  summary: 'Dados de quem está logado',
  responses: { 200: respostaJson(ContaSchema), ...respostasDeErro(401) },
})

const atualizarApelido = createRoute({
  ...logado,
  method: 'patch',
  path: '/',
  summary: 'Muda o apelido mostrado no ranking',
  request: { body: corpoJson(AtualizarApelidoSchema) },
  responses: { 200: respostaJson(ApelidoSchema), ...respostasDeErro(400, 401, 409) },
})

const excluir = createRoute({
  ...logado,
  method: 'delete',
  path: '/',
  summary: 'Exclui a conta e tudo o que é dela: sessões, provas, respostas, favoritas, reportes e ofensiva',
  responses: { 204: { description: 'Conta excluída' }, ...respostasDeErro(401) },
})

const historico = createRoute({
  ...logado,
  method: 'get',
  path: '/provas',
  summary: 'Lista as últimas 50 provas finalizadas',
  responses: { 200: respostaJson(HistoricoSchema), ...respostasDeErro(401) },
})

export const conta = criarRouter()
  .openapi(obter, async c => {
    const { id, email, apelido } = c.var.usuario
    const { equipe, provas } = c.var.servicos
    const [admin, nivel] = await Promise.all([equipe.ehAdmin(email), provas.nivelDe(id)])
    return c.json({ email, apelido, admin, dono: equipe.ehDono(email), nivel }, 200)
  })
  .openapi(atualizarApelido, async c =>
    c.json({ apelido: await c.var.servicos.conta.mudarApelido(c.var.usuario.id, c.req.valid('json').apelido) }, 200),
  )
  .openapi(excluir, async c => {
    await c.var.servicos.conta.excluir(c.var.usuario.id)
    apagarCookieDeSessao(c)
    return c.body(null, 204)
  })
  .openapi(historico, async c => c.json({ provas: await c.var.servicos.provas.listarHistorico(c.var.usuario.id) }, 200))
