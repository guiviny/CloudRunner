import { createRoute } from '@hono/zod-openapi'
import { exigirLogin } from '../../../shared/api/autenticacao'
import { COM_LOGIN, criarRouter, respostaJson, respostasDeErro } from '../../../shared/api/openapi'
import { OfensivaSchema } from './schemas'

const obter = createRoute({
  method: 'get',
  path: '/',
  tags: ['Ofensiva'],
  summary: 'Dias seguidos de estudo e mapa de atividade de quem está logado',
  security: COM_LOGIN,
  middleware: exigirLogin,
  responses: { 200: respostaJson(OfensivaSchema), ...respostasDeErro(401) },
})

export const ofensiva = criarRouter().openapi(obter, async c =>
  c.json(await c.var.servicos.ofensiva.obter(c.var.usuario.id), 200),
)
