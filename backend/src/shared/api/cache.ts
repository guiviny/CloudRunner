import type { Context } from 'hono'
import { createMiddleware } from 'hono/factory'
import { ErroDeNegocio } from '../domain/erros'

const PUBLICA = 'public, max-age=60'

/** Deixa a Cloudflare e o navegador guardarem a resposta por 1 minuto. Só para rotas iguais para todo mundo. */
export const guardarPorUmMinuto = (c: Context) => c.header('cache-control', PUBLICA)

/**
 * Obrigatório nas rotas com guardarPorUmMinuto. O cache guarda uma cópia por endereço: com "?x=1", "?x=2" ou uma letra
 * escrita como "%72", cada pedido passaria por ele e chegaria ao banco.
 */
export const recusarOutrosEnderecos = createMiddleware(async (c, next) => {
  if (/[?%]/.test(c.req.url)) throw new ErroDeNegocio('invalido', 'Esta rota não aceita parâmetros')
  await next()
})

/**
 * O cache da Cloudflare fica na frente do Worker e não olha o cookie: uma resposta pessoal guardada iria para outra
 * pessoa. Por isso, nada é guardado, a não ser o que deu certo em uma rota que chamou guardarPorUmMinuto.
 */
export const semCachePorPadrao = createMiddleware(async (c, next) => {
  await next()
  if (c.res.status !== 200 || c.res.headers.get('cache-control') !== PUBLICA) c.header('cache-control', 'private, no-store')
})
