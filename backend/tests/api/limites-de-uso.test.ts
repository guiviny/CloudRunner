import { describe, expect, it } from 'vitest'
import { app, entrar, env, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

/** Recusa quando `aberto` é falso e anota as chaves contadas. */
function limite(aberto: boolean) {
  const chaves: string[] = []
  const limit = async ({ key }: RateLimitOptions) => {
    chaves.push(key)
    return { success: aberto }
  }
  return { chaves, limite: { limit } as unknown as RateLimit }
}
const semBanco = new Proxy({} as D1Database, {
  get: () => {
    throw new Error('consultou o banco')
  },
})

const pedir = (ambiente: typeof env, metodo: string, caminho: string, corpo?: unknown, headers: Record<string, string> = {}) =>
  app.request(`https://app.test/api${caminho}`, {
    method: metodo,
    headers: { origin: 'https://app.test', 'content-type': 'application/json', ...headers },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  }, ambiente)

const REDE = { 'cf-connecting-ip': '2001:db8:1:2:aaaa::9' }

describe('sorteios', () => {
  const SORTEIOS = [['GET', '/estudo/questoes?quantidade=1', undefined], ['POST', '/provas', { quantidade: 1 }]] as const

  it('acima do limite da rede, recusa com 429 sem consultar o banco, mesmo com um cookie', async () => {
    const { limite: LIMITE_DE_SORTEIOS, chaves } = limite(false)
    for (const [metodo, caminho, corpo] of SORTEIOS) {
      const r = await pedir({ ...env, DB: semBanco, LIMITE_DE_SORTEIOS }, metodo, caminho, corpo, { ...REDE, cookie: 'sessao=falsa' })
      expect(r.status).toBe(429)
      expect(await r.json()).toMatchObject({ erro: { codigo: 'muitos_pedidos' } })
    }
    expect(chaves).toEqual(['2001:db8:1:2', '2001:db8:1:2'])
  })

  it('não atinge as outras rotas nem o ambiente local, que não tem o cabeçalho da rede', async () => {
    await semear({ S3: 1 })
    const { limite: LIMITE_DE_SORTEIOS } = limite(false)
    const ambiente = { ...env, LIMITE_DE_SORTEIOS }
    expect((await pedir(ambiente, 'GET', '/topicos', undefined, REDE)).status).toBe(200)
    expect((await pedir(ambiente, 'POST', '/provas/x/finalizar', { respostas: [] }, REDE)).status).toBe(404)
    for (const [metodo, caminho, corpo] of SORTEIOS) expect((await pedir(ambiente, metodo, caminho, corpo)).status).toBeLessThan(300)
  })
})

describe('gravações', () => {
  const gravacoes = (id: number) => [
    ['POST', '/estudo/respostas', { questaoId: id, alternativas: ['a'] }],
    ['PUT', `/favoritas/${id}`, undefined],
    ['DELETE', `/favoritas/${id}`, undefined],
    ['PUT', `/reportes/${id}`, { motivo: 'outro', comentario: 'Texto cortado' }],
  ] as const

  it('acima do limite da conta, recusa com 429 e não grava nada', async () => {
    const [id] = await semear({ S3: 1 })
    const cookie = await entrar('ana@x.test')
    const ana = await env.DB.prepare('SELECT id FROM usuarios').first<string>('id')
    const { limite: LIMITE_DE_GRAVACOES, chaves } = limite(false)
    for (const [metodo, caminho, corpo] of gravacoes(id!))
      expect((await pedir({ ...env, LIMITE_DE_GRAVACOES }, metodo, caminho, corpo, { cookie })).status).toBe(429)
    expect(chaves).toEqual([ana, ana, ana, ana])
    for (const tabela of ['primeiras_respostas', 'favoritas', 'reportes', 'atividade_diaria'])
      expect(await env.DB.prepare(`SELECT COUNT(*) n FROM ${tabela}`).first('n')).toBe(0)
  })

  it('não conta quem não entrou nem as leituras', async () => {
    const [id] = await semear({ S3: 1 })
    const cookie = await entrar('ana@x.test')
    const { limite: LIMITE_DE_GRAVACOES, chaves } = limite(false)
    const ambiente = { ...env, LIMITE_DE_GRAVACOES }
    for (const [metodo, caminho, corpo] of gravacoes(id!)) expect((await pedir(ambiente, metodo, caminho, corpo)).status).toBe(401)
    for (const caminho of ['/favoritas', '/estudo/erradas', '/eu']) expect((await pedir(ambiente, 'GET', caminho, undefined, { cookie })).status).toBe(200)
    expect(chaves).toEqual([])
  })
})

it('os limites do wrangler.jsonc existem e deixam passar o uso normal', async () => {
  for (const nome of ['LIMITE_DE_SORTEIOS', 'LIMITE_DE_GRAVACOES'] as const) {
    // 121 não cabem nem em dois minutos, se ele virar no meio do teste
    const vezes = await Promise.all(Array.from({ length: 121 }, () => env[nome].limit({ key: 'teste' })))
    const aceitas = vezes.filter(v => v.success).length
    expect(aceitas).toBeGreaterThanOrEqual(60)
    expect(aceitas).toBeLessThanOrEqual(120)
  }
})
