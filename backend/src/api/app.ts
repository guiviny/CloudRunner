import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { csrf } from 'hono/csrf'
import { HTTPException } from 'hono/http-exception'
import { ErroDeNegocio, type CodigoErro } from '../domain/erros'
import { adminRotas } from './admin-rotas'
import type { Ambiente, CasosDeUso, Env } from './ambiente'
import { authRotas } from './auth-rotas'
import { estudoRotas } from './estudo-rotas'
import { euRotas } from './eu-rotas'
import { provaRotas } from './prova-rotas'

const STATUS = {
  invalido: 400,
  nao_autenticado: 401,
  proibido: 403,
  nao_encontrado: 404,
  conflito: 409,
} as const satisfies Record<CodigoErro, number>

const erro = (codigo: string, mensagem: string, detalhes?: string[]) => ({ erro: { codigo, mensagem, detalhes } })

export function criarApp(montar: (env: Env) => CasosDeUso) {
  const app = new Hono<Ambiente>().basePath('/api')

  app.use(csrf())
  app.use(bodyLimit({ maxSize: 1024 * 1024, onError: c => c.json(erro('muito_grande', 'Envie no máximo 1 MB'), 413) }))
  app.use(async (c, next) => {
    c.set('casos', montar(c.env))
    await next()
  })

  app.get('/saude', c => c.json({ ok: true }))
  app.get('/topicos', async c => c.json({ topicos: await c.var.casos.estudo.topicos() }))
  app.get('/ranking', async c => {
    c.header('cache-control', 'public, max-age=60')
    return c.json({ ranking: await c.var.casos.provas.ranking() })
  })
  app.route('/estudo', estudoRotas)
  app.route('/provas', provaRotas)
  app.route('/auth', authRotas)
  app.route('/eu', euRotas)
  app.route('/admin', adminRotas)

  app.notFound(c => c.json(erro('nao_encontrado', 'Rota não encontrada'), 404))
  app.onError((e, c) => {
    if (e instanceof ErroDeNegocio) return c.json(erro(e.codigo, e.message, e.detalhes), STATUS[e.codigo])
    if (e instanceof HTTPException) return c.json(erro('requisicao', e.message || 'Requisição recusada'), e.status)
    console.error(e)
    return c.json(erro('interno', 'Erro interno. Tente novamente'), 500)
  })
  return app
}
