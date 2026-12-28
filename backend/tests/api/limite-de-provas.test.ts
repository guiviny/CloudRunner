import { expect, it, vi } from 'vitest'
import { app, chamar, entrar, env, fazerProva, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

const provas = () => env.DB.prepare('SELECT COUNT(*) n FROM provas').first<number>('n')

/** Libera sempre: o que se testa aqui é a contagem do banco. */
const semBarreira = { ...env, LIMITE_DE_PROVAS: { limit: async () => ({ success: true }) } as unknown as RateLimit }

const iniciar = async (cookie = '', ambiente = semBarreira) =>
  (await app.request('https://app.test/api/provas', {
    method: 'POST',
    headers: { origin: 'https://app.test', 'content-type': 'application/json', cookie },
    body: JSON.stringify({ quantidade: 1 }),
  }, ambiente)).status
const envelhecer = (ms: number) => env.DB.prepare('UPDATE provas SET iniciada_em = iniciada_em - ?').bind(ms).run()

it('cada conta para em 5 por minuto, mesmo com pedidos simultâneos', async () => {
  await semear({ S3: 1 })
  const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
  const status = await Promise.all(Array.from({ length: 25 }, () => iniciar(ana)))
  expect(status.filter(s => s === 201)).toHaveLength(5)
  expect(status.filter(s => s === 429)).toHaveLength(20)
  expect(await provas()).toBe(5)
  expect(await iniciar(bia)).toBe(201)
  await envelhecer(61_000)
  expect(await iniciar(ana)).toBe(201)
})

it('cada conta para em 20 em 24 horas, e a mensagem diz o limite', async () => {
  await semear({ S3: 1 })
  const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
  const HORA = 60 * 60_000
  for (let i = 0; i < 20; i++) {
    expect(await iniciar(ana)).toBe(201)
    await envelhecer(HORA)
  }
  const r = await chamar('POST', '/provas', { quantidade: 1 }, ana)
  expect(r.status).toBe(429)
  expect(r.corpo.erro.mensagem).toContain('20 a cada 24 horas')
  expect(await iniciar(bia)).toBe(201)
  await envelhecer(4 * HORA) // a primeira das vinte completa 24 horas
  expect(await iniciar(ana)).toBe(201)
  expect(await iniciar(ana)).toBe(429)
})

it('o mesmo visitante para em 3 em 24 horas, e entrar na conta libera', async () => {
  await semear({ S3: 1 })
  let cookie = ''
  const visitar = async (topicos: string[] = [], outro = '') => {
    const r = await app.request('https://app.test/api/provas', {
      method: 'POST',
      headers: { origin: 'https://app.test', 'content-type': 'application/json', cookie: [cookie, outro].filter(Boolean).join('; ') },
      body: JSON.stringify({ quantidade: 1, topicos }),
    }, semBarreira)
    const novo = r.headers.getSetCookie()[0]
    if (novo) {
      expect(novo).toMatch(/HttpOnly/)
      cookie = novo.split(';')[0]!
    }
    return r
  }
  const agora = Date.now()
  const relogio = vi.spyOn(Date, 'now')
  try {
    expect((await visitar(['Nenhum'])).status).toBe(404) // não iniciou, não conta
    for (let hora = 0; hora < 3; hora++) {
      relogio.mockReturnValue(agora + hora * 3_600_000)
      expect((await visitar()).status).toBe(201)
    }
    const recusada = await visitar()
    expect(recusada.status).toBe(429)
    expect((await recusada.json<any>()).erro.mensagem).toContain('até 3 provas')
    relogio.mockReturnValue(agora + 24 * 3_600_000) // a primeira completa 24 horas
    expect((await visitar()).status).toBe(201)
    expect((await visitar()).status).toBe(429)
    relogio.mockRestore()
    expect((await visitar([], await entrar('ana@x.test'))).status).toBe(201)
    cookie = 'provas_sem_login=lixo..%20.-1'
    expect((await visitar()).status).toBe(201)
  } finally {
    relogio.mockRestore()
  }
})

it('visitantes diferentes não dividem o limite nem gastam gravações', async () => {
  await semear({ S3: 1 })
  const fechada = { ...env, LIMITE_DE_PROVAS: { limit: async () => ({ success: false }) } as unknown as RateLimit }
  const status = await Promise.all(Array.from({ length: 40 }, () => iniciar('', fechada)))
  expect(status).toEqual(Array(40).fill(201))
  expect(await provas()).toBe(0)
  expect(await iniciar(await entrar('ana@x.test'), fechada)).toBe(429)
})

it('a prova de visitante não pode ser alterada', async () => {
  await semear({ S3: 3 })
  const prova = (await chamar('POST', '/provas', { quantidade: 3 })).corpo
  const [dados, assinatura] = prova.id.split('~')
  const finalizar = async (id: string) => (await chamar('POST', `/provas/${id}/finalizar`, { respostas: [] })).status
  expect(await finalizar(prova.id)).toBe(200)
  for (const id of [`${dados}-1~${assinatura}`, `${dados.replace(/-\w+$/, '')}~${assinatura}`, `${dados}~${'0'.repeat(64)}`, `${dados}~`, dados, '~'])
    expect(await finalizar(id)).toBe(404)
})

it('a prova de visitante deixa de ser aceita um dia depois do prazo', async () => {
  await semear({ S3: 1 })
  const { id } = (await chamar('POST', '/provas', { quantidade: 1 })).corpo
  const finalizar = async () => (await chamar('POST', `/provas/${id}/finalizar`, { respostas: [] })).status
  const agora = Date.now()
  const relogio = vi.spyOn(Date, 'now')
  try {
    relogio.mockReturnValue(agora + 23 * 3_600_000)
    expect(await finalizar()).toBe(200)
    relogio.mockReturnValue(agora + 25 * 3_600_000)
    expect(await finalizar()).toBe(404)
  } finally {
    relogio.mockRestore()
  }
})

it('a limpeza diária apaga as vencidas, mas mantém o histórico e as recentes', async () => {
  await semear({ S3: 1 })
  const ana = await entrar('ana@x.test')
  const limpar = () => app.scheduled({} as ScheduledController, env)
  const vencerHa = (horas: number) => env.DB.prepare('UPDATE provas SET expira_em = ?').bind(Date.now() - horas * 3_600_000).run()
  // Como as de visitante que ficaram gravadas de antes
  await env.DB.prepare("INSERT INTO provas (id, questoes, total, iniciada_em, expira_em) VALUES ('antiga', '[1]', 1, 0, 0)").run()

  await fazerProva(ana, 1, 1)
  await iniciar(ana)
  await vencerHa(23)
  await limpar()
  expect(await provas()).toBe(3)

  await vencerHa(25)
  await iniciar(ana)
  await limpar()
  expect(await provas()).toBe(2)
  expect((await chamar('GET', '/eu/provas', undefined, ana)).corpo.provas).toHaveLength(1)
})
