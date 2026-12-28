import { expect, it, vi } from 'vitest'
import { app, entrar, env, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

const PUBLICAS = ['/api/ranking', '/api/topicos']
const cache = async (caminho: string, cookie = '', ambiente: object = env) => {
  const r = await app.request(`https://app.test${caminho}`, { headers: { cookie } }, ambiente)
  return [r.status, r.headers.get('cache-control')]
}

it('só tópicos e ranking podem ser guardados, com ou sem login', async () => {
  await semear({ S3: 1 })
  // Rota nova entra aqui sozinha: se for pública e puder ser guardada, inclua em PUBLICAS
  const rotas = app.openAPIRegistry.definitions.flatMap(d => (d.type === 'route' && d.route.method === 'get' ? [d.route.path.replace(/(.)\/$/, '$1')] : []))
  expect(rotas).toEqual(expect.arrayContaining([...PUBLICAS, '/api/eu', '/api/favoritas', '/api/estudo/erradas', '/api/admin/questoes']))
  for (const cookie of ['', await entrar('admin@escola.test')])
    for (const rota of [...rotas, '/api/estudo/questoes?quantidade=1', '/api/nao-existe']) {
      const [, valor] = await cache(rota, cookie)
      expect([rota, valor]).toEqual([rota, PUBLICAS.includes(rota) ? 'public, max-age=60' : 'private, no-store'])
    }
})

it('um erro nunca é guardado, nem nas rotas públicas', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  const semBanco = { ...env, DB: { prepare: () => { throw new Error('fora do ar') } } }
  for (const rota of PUBLICAS) expect(await cache(rota, '', semBanco)).toEqual([500, 'private, no-store'])
  vi.restoreAllMocks()
})

it('nas rotas públicas, outro endereço para a mesma resposta é recusado sem consultar o banco', async () => {
  const semBanco = { ...env, DB: new Proxy({}, { get: () => { throw new Error('consultou o banco') } }) }
  for (const rota of ['/api/ranking?x=1', '/api/topicos?x=1', '/api/ranking?', '/api/%72anking', '/api/t%6Fpicos'])
    expect([rota, ...(await cache(rota, '', semBanco))]).toEqual([rota, 400, 'private, no-store'])
})
