import { createRoute } from '@hono/zod-openapi'
import { loginOpcional } from '../../../shared/api/autenticacao'
import { limitarSorteios, respeitarLimite } from '../../../shared/api/limite'
import { corpoJson, criarRouter, emOrdem, LOGIN_OPCIONAL, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { FinalizarProvaSchema, IniciarProvaSchema, ProvaIdSchema, ProvaIniciadaSchema, ResultadoSchema } from './schemas'
import { contarProvaDeVisitante } from './visitante'

const qualquerPessoa = { tags: ['Provas'], security: LOGIN_OPCIONAL, middleware: loginOpcional }

const iniciar = createRoute({
  ...qualquerPessoa,
  method: 'post',
  path: '/',
  middleware: emOrdem(limitarSorteios, loginOpcional),
  summary: 'Inicia uma prova; só pontua no ranking se feita com login',
  request: { body: corpoJson(IniciarProvaSchema) },
  responses: { 201: respostaJson(ProvaIniciadaSchema, 'Criado'), ...respostasDeErro(400, 404, 429) },
})

const finalizar = createRoute({
  ...qualquerPessoa,
  method: 'post',
  path: '/{id}/finalizar',
  summary: 'Corrige a prova, que aceita um único envio; se iniciada sem login, devolve só a nota, e repetir as mesmas respostas devolve a mesma nota',
  request: { params: ProvaIdSchema, body: corpoJson(FinalizarProvaSchema) },
  responses: { 200: respostaJson(ResultadoSchema), ...respostasDeErro(400, 404, 409) },
})

export const provas = criarRouter()
  .openapi(iniciar, async c => {
    const usuarioId = c.var.usuario?.id ?? null
    if (usuarioId) await respeitarLimite(c.env.LIMITE_DE_PROVAS, usuarioId)
    const registrar = usuarioId ? null : contarProvaDeVisitante(c)
    const prova = await c.var.servicos.provas.iniciar({ usuarioId, ...c.req.valid('json') })
    registrar?.()
    return c.json(prova, 201)
  })
  .openapi(finalizar, async c => {
    const usuarioId = c.var.usuario?.id ?? null
    const { id } = c.req.valid('param')
    return c.json(await c.var.servicos.provas.finalizar({ id, usuarioId, ...c.req.valid('json') }), 200)
  })
