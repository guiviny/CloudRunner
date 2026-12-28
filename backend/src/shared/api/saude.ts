import { createRoute, z } from '@hono/zod-openapi'
import { criarRouter, respostaJson } from './openapi'

const verificar = createRoute({
  method: 'get',
  path: '/',
  tags: ['Saude'],
  summary: 'Verifica se a API está no ar',
  responses: { 200: respostaJson(z.strictObject({ ok: z.literal(true) }).openapi('SaudeResponse')) },
})

export const saude = criarRouter().openapi(verificar, c => c.json({ ok: true as const }, 200))
