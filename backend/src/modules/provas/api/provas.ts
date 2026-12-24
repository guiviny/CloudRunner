import { createRoute } from '@hono/zod-openapi'
import { loginOpcional } from '../../../shared/api/autenticacao'
import { corpoJson, criarRouter, LOGIN_OPCIONAL, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { finalizarProva, iniciarProva } from '../application/provas'
import { FinalizarProvaSchema, IniciarProvaSchema, ProvaIdSchema, ProvaIniciadaSchema, ResultadoSchema } from './schemas'

const qualquerPessoa = { tags: ['Provas'], security: LOGIN_OPCIONAL, middleware: loginOpcional }

const iniciar = createRoute({
  ...qualquerPessoa,
  method: 'post',
  path: '/',
  summary: 'Inicia uma prova; só pontua no ranking se feita com login',
  request: { body: corpoJson(IniciarProvaSchema) },
  responses: { 201: respostaJson(ProvaIniciadaSchema, 'Criado'), ...respostasDeErro(400, 404) },
})

const finalizar = createRoute({
  ...qualquerPessoa,
  method: 'post',
  path: '/{id}/finalizar',
  summary: 'Corrige a prova; cada prova aceita um único envio',
  request: { params: ProvaIdSchema, body: corpoJson(FinalizarProvaSchema) },
  responses: { 200: respostaJson(ResultadoSchema), ...respostasDeErro(400, 404, 409) },
})

export const provas = criarRouter()
  .openapi(iniciar, async c => {
    const usuarioId = c.var.usuario?.id ?? null
    return c.json(await iniciarProva(c.var.deps, { usuarioId, ...c.req.valid('json') }), 201)
  })
  .openapi(finalizar, async c => {
    const usuarioId = c.var.usuario?.id ?? null
    const { id } = c.req.valid('param')
    return c.json(await finalizarProva(c.var.deps, { id, usuarioId, ...c.req.valid('json') }), 200)
  })
