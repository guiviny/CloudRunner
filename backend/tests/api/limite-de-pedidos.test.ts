import { expect, it } from 'vitest'
import { app, env } from './ajuda'

/** Falha se for usado: o pedido recusado não pode chegar ao banco. */
const semBanco = new Proxy({} as D1Database, {
  get: () => {
    throw new Error('consultou o banco')
  },
})

/** Recusa tudo e anota as chaves contadas. */
function fechado() {
  const chaves: string[] = []
  const limit = async ({ key }: RateLimitOptions) => {
    chaves.push(key)
    return { success: false }
  }
  return { chaves, ambiente: { ...env, DB: semBanco, LIMITE_DE_PEDIDOS: { limit } as unknown as RateLimit } }
}

const pedir = (ambiente: typeof env, headers: Record<string, string>, caminho = '/topicos') =>
  app.request(`https://app.test/api${caminho}`, { headers }, ambiente)

it('acima do teto, recusa com 429 sem consultar o banco', async () => {
  const { ambiente } = fechado()
  for (const caminho of ['/topicos', '/ranking', '/eu', '/nao-existe']) {
    const r = await pedir(ambiente, { 'cf-connecting-ip': '203.0.113.7' }, caminho)
    expect(r.status).toBe(429)
    expect(await r.json()).toMatchObject({ erro: { codigo: 'muitos_pedidos', mensagem: expect.any(String) } })
  }
})

it('conta por rede: o IPv4 inteiro e o bloco /64 no IPv6', async () => {
  const { ambiente, chaves } = fechado()
  for (const ip of ['203.0.113.7', '2001:db8:1:2::1', '2001:db8:1:2:aaaa::9']) await pedir(ambiente, { 'cf-connecting-ip': ip })
  expect(chaves).toEqual(['203.0.113.7', '2001:db8:1:2', '2001:db8:1:2'])
})

it('um cookie falso não escapa do teto', async () => {
  const { ambiente, chaves } = fechado()
  const r = await pedir(ambiente, { 'cf-connecting-ip': '203.0.113.7', cookie: 'sessao=falsa' })
  expect(r.status).toBe(429)
  expect(chaves).toEqual(['203.0.113.7'])
})

it('sem o cabeçalho da Cloudflare, não limita', async () => {
  const { ambiente, chaves } = fechado()
  // Rota inexistente: passa pelo teto e responde sem precisar do banco
  expect((await pedir(ambiente, {}, '/nao-existe')).status).toBe(404)
  expect(chaves).toEqual([])
})
