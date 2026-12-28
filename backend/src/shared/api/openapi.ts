import { swaggerUI } from '@hono/swagger-ui'
import { OpenAPIHono, z } from '@hono/zod-openapi'
import type { MiddlewareHandler } from 'hono'
import { createMiddleware } from 'hono/factory'
import { ErroDeNegocio } from '../domain/erros'
import type { Ambiente } from './ambiente'
import { rotaNaoEncontrada } from './erros'

z.config(z.locales.pt())

/** Router com validação e documentação. Cada arquivo de rotas cria o seu com esta função. */
export const criarRouter = () =>
  new OpenAPIHono<Ambiente>({
    defaultHook: r => {
      if (!r.success)
        throw new ErroDeNegocio(
          'invalido',
          'Dados inválidos',
          r.error.issues.map(i => `${i.path.join('.') || 'corpo'}: ${i.message}`),
        )
    },
  })

const ErroSchema = z
  .strictObject({
    erro: z.strictObject({
      codigo: z.string().openapi({ examples: ['invalido', 'nao_autenticado', 'proibido', 'nao_encontrado', 'conflito', 'muitos_pedidos'] }),
      mensagem: z.string().openapi({ description: 'Texto pronto para mostrar à pessoa' }),
      detalhes: z.array(z.string()).optional().openapi({ description: 'Um item por problema, em erros de validação' }),
    }),
  })
  .openapi('ErroResponse')

const DESCRICAO_DO_ERRO = {
  400: 'Dados inválidos',
  401: 'É preciso entrar na conta',
  403: 'Sem permissão',
  404: 'Não encontrado',
  409: 'Conflito com o estado atual',
  429: 'Muitos pedidos em pouco tempo',
}
type StatusDeErro = keyof typeof DESCRICAO_DO_ERRO

export const respostaJson = <S extends z.ZodType>(schema: S, description = 'Sucesso') => ({
  description,
  content: { 'application/json': { schema } },
})

export const respostasDeErro = <S extends StatusDeErro>(...status: S[]) =>
  Object.fromEntries(status.map(s => [s, respostaJson(ErroSchema, DESCRICAO_DO_ERRO[s])])) as Record<
    S,
    ReturnType<typeof respostaJson<typeof ErroSchema>>
  >

/** required: sem ele, um pedido sem content-type passaria sem validação. */
export const corpoJson = <S extends z.ZodType>(schema: S) => ({
  required: true,
  content: { 'application/json': { schema } },
})

/** Para uma rota com mais de um middleware. Com uma lista comum, o TypeScript perderia o que cada um põe em c.var. */
export const emOrdem = <M extends MiddlewareHandler<any>[]>(...middlewares: M): M => middlewares

export const COOKIE_DE_SESSAO = 'sessao'
export const COM_LOGIN: Record<string, string[]>[] = [{ sessao: [] }]
export const LOGIN_OPCIONAL: Record<string, string[]>[] = [{}, { sessao: [] }]

const somenteLocal = createMiddleware(async (c, next) => {
  if (!['localhost', '127.0.0.1'].includes(new URL(c.req.url).hostname)) return rotaNaoEncontrada(c)
  await next()
})

/** /api/docs e /api/openapi.json, só no ambiente local: publicadas, respondem 404. */
export function publicarDocumentacao(app: ReturnType<typeof criarRouter>) {
  app.openAPIRegistry.registerComponent('securitySchemes', 'sessao', { type: 'apiKey', in: 'cookie', name: COOKIE_DE_SESSAO })
  app.use('/api/docs', somenteLocal)
  app.use('/api/openapi.json', somenteLocal)
  app.get('/api/docs', swaggerUI({ url: '/api/openapi.json', title: 'API de simulados', version: '5.36.0' }))
  app.doc31('/api/openapi.json', {
    openapi: '3.1.0',
    info: {
      title: 'API de simulados',
      version: '1.0.0',
      description:
        'O login usa um cookie httpOnly, enviado sozinho pelo navegador. Todo erro segue ErroResponse. ' +
        'Qualquer rota pode responder 429 (muitos_pedidos) se a mesma rede fizer pedidos demais em pouco tempo.',
    },
  })
}
