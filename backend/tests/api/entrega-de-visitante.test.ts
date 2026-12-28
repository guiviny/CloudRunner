import { expect, it, vi } from 'vitest'
import { app, chamar, entrar, env, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

const HORA = 3_600_000
const iniciar = async (quantidade: number) => (await chamar('POST', '/provas', { quantidade })).corpo
const finalizar = (id: string, enviadas: unknown[], cookie?: string) =>
  chamar('POST', `/provas/${id}/finalizar`, { respostas: enviadas }, cookie)
const entregas = async () => (await env.DB.prepare('SELECT * FROM entregas_de_visitante').all()).results
const contar = (tabela: string) => env.DB.prepare(`SELECT COUNT(*) n FROM ${tabela}`).first<number>('n')
const limpar = (ambiente = env) => app.scheduled({} as ScheduledController, ambiente)
const letra = (questao: any, texto: string) => questao.alternativas.find((a: any) => a.texto === texto).id

it('reenviar as mesmas respostas devolve a mesma nota, e outras dão 409', async () => {
  await semear({ S3: 10 })
  const { id, questoes } = await iniciar(10)
  const certas = respostas(questoes, 7)
  const primeira = await finalizar(id, certas)
  expect(primeira.corpo).toMatchObject({ acertos: 7, pontos: 105 })
  const gravadas = await entregas()
  expect(gravadas).toHaveLength(1)

  expect(await finalizar(id, certas)).toEqual(primeira)
  // Entrar na conta não abre outra chance
  const ana = await entrar('ana@x.test')
  for (const outras of [respostas(questoes, 8), respostas(questoes, 6), []])
    for (const cookie of [undefined, ana]) {
      const r = await finalizar(id, outras, cookie)
      expect(r.status).toBe(409)
      expect(r.corpo).toEqual({ erro: { codigo: 'conflito', mensagem: 'Esta prova já foi finalizada' } })
    }
  expect(await finalizar(id, certas)).toEqual(primeira)
  expect(await entregas()).toEqual(gravadas)
})

it('ordem, letras repetidas, em branco e questões de fora não mudam a entrega', async () => {
  const todas = await semear({ S3: 4 })
  const { id, questoes } = await iniciar(3)
  const [q1, q2, q3] = questoes
  const deFora = todas.find(t => !questoes.some((q: any) => q.id === t))!
  const [certa1, certa2, errada2] = [letra(q1, 'certa'), letra(q2, 'certa'), letra(q2, 'errada 1')]

  const primeira = await finalizar(id, [
    { questaoId: q1.id, alternativas: [certa1] },
    { questaoId: q2.id, alternativas: [certa2, errada2] },
  ])
  expect(primeira.corpo).toMatchObject({ acertos: 1, total: 3 })
  const repetida = await finalizar(id, [
    { questaoId: 999_999, alternativas: ['a'] },
    { questaoId: deFora, alternativas: ['b'] },
    { questaoId: q2.id, alternativas: [errada2, certa2, errada2] },
    { questaoId: q3.id, alternativas: [] },
    { questaoId: q1.id, alternativas: [certa1, certa1] },
  ])
  expect(repetida).toEqual(primeira)
})

it('letras inexistentes e questões repetidas não servem para sondar o gabarito', async () => {
  await semear({ S3: 2 })
  const { id, questoes } = await iniciar(2)
  const [q1, q2] = questoes
  const certa = { questaoId: q1.id, alternativas: [letra(q1, 'certa')] }
  expect((await finalizar(id, [certa])).corpo.acertos).toBe(1)
  for (const outras of [
    [{ ...certa, alternativas: [...certa.alternativas, 'z'] }],
    [certa, { questaoId: q2.id, alternativas: ['z'] }],
    [certa, { ...certa, alternativas: [letra(q1, 'errada 1')] }], // vale a última
    [certa, { ...certa, alternativas: [] }],
  ])
    expect((await finalizar(id, outras)).status).toBe(409)
  // A última é a mesma: continua sendo a mesma entrega
  expect((await finalizar(id, [{ ...certa, alternativas: ['z'] }, certa])).corpo.acertos).toBe(1)
})

it('em envios simultâneos, só um conjunto de respostas vence', async () => {
  await semear({ S3: 10 })
  const { id, questoes } = await iniciar(10)
  const envios = await Promise.all(
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap(n => [n, n]).map(async n => ({ n, r: await finalizar(id, respostas(questoes, n)) })),
  )
  const aceitos = envios.filter(e => e.r.status === 200)
  expect(aceitos).toHaveLength(2) // o vencedor e o reenvio igual
  expect(new Set(aceitos.map(e => e.n)).size).toBe(1)
  expect(aceitos[0]!.r.corpo.acertos).toBe(aceitos[0]!.n)
  expect(envios.filter(e => e.r.status === 409)).toHaveLength(18)
  expect(await entregas()).toHaveLength(1)
})

it('o reenvio devolve os mesmos pontos, mesmo se a dificuldade mudar', async () => {
  await semear({ S3: 1 })
  const { id, questoes } = await iniciar(1)
  const primeira = await finalizar(id, respostas(questoes))
  expect(primeira.corpo.pontos).toBe(15)
  await env.DB.prepare('UPDATE questoes SET responderam = 10, acertaram = 1').run()
  expect(await finalizar(id, respostas(questoes))).toEqual(primeira)
})

it('um pedido recusado ou com falha não consome a entrega', async () => {
  await semear({ S3: 2 })
  const { id, questoes } = await iniciar(2)
  expect((await finalizar(id, [{ questaoId: 'x' }])).status).toBe(400)

  await env.DB.prepare('ALTER TABLE questoes RENAME TO fora_do_ar').run()
  const erros = vi.spyOn(console, 'error').mockImplementation(() => {})
  const url = `https://app.test/api/provas/${id}/finalizar`
  const headers = { origin: 'https://app.test', 'content-type': 'application/json' }
  const falha = await app.request(url, { method: 'POST', headers, body: '{"respostas":[]}' }, env)
  erros.mockRestore()
  expect(falha.status).toBe(500)
  await env.DB.prepare('ALTER TABLE fora_do_ar RENAME TO questoes').run()

  expect(await entregas()).toEqual([])
  expect((await finalizar(id, respostas(questoes))).corpo.acertos).toBe(2)
})

it('o banco não guarda o id nem as respostas', async () => {
  await semear({ S3: 1 })
  const { id, questoes, expiraEm } = await iniciar(1)
  await finalizar(id, respostas(questoes))
  const hash = expect.stringMatching(/^[0-9a-f]{64}$/)
  expect(await entregas()).toEqual([{ prova_hash: hash, respostas_hash: hash, pontos: 15, expira_em: expiraEm }])
  expect(JSON.stringify(await entregas())).not.toContain(id.split('~')[1])
})

it('a limpeza só apaga a entrega quando a prova deixa de ser aceita', async () => {
  await semear({ S3: 1 })
  const { id, questoes, expiraEm } = await iniciar(1)
  await finalizar(id, respostas(questoes))
  const relogio = vi.spyOn(Date, 'now')
  try {
    relogio.mockReturnValue(expiraEm + 24 * HORA) // último instante em que é aceita
    await limpar()
    expect(await entregas()).toHaveLength(1)
    expect((await finalizar(id, [])).status).toBe(409)

    relogio.mockReturnValue(expiraEm + 24 * HORA + 1)
    expect((await finalizar(id, [])).status).toBe(404)
    await limpar()
    expect(await entregas()).toEqual([])
    expect((await finalizar(id, [])).status).toBe(404)
  } finally {
    relogio.mockRestore()
  }
})

it('a limpeza apaga as sessões vencidas de todos e mantém as válidas', async () => {
  const [ana] = [await entrar('ana@x.test'), await entrar('bia@x.test'), await entrar('caio@x.test')]
  await env.DB.prepare("UPDATE sessoes SET expira_em = ? WHERE usuario_id IN (SELECT id FROM usuarios WHERE email <> 'ana@x.test')")
    .bind(Date.now() - 1).run()
  await limpar()
  expect(await contar('sessoes')).toBe(1)
  expect((await chamar('GET', '/eu', undefined, ana)).status).toBe(200)
})

it.each(['provas', 'entregas_de_visitante', 'sessoes'])('se a limpeza de %s falhar, as outras rodam e o erro aparece', async quebrada => {
  await entrar('ana@x.test')
  await env.DB.batch([
    env.DB.prepare('UPDATE sessoes SET expira_em = 0'),
    env.DB.prepare("INSERT INTO provas (id, questoes, total, iniciada_em, expira_em) VALUES ('antiga', '[1]', 1, 0, 0)"),
    env.DB.prepare("INSERT INTO entregas_de_visitante VALUES ('p', 'r', 0, 0)"),
    env.DB.prepare(`CREATE TRIGGER quebra BEFORE DELETE ON ${quebrada} BEGIN SELECT RAISE(ABORT, 'quebrou'); END`),
  ])
  const erros = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    await expect(limpar()).rejects.toThrow('1 de 3 limpezas falharam')
    expect(erros).toHaveBeenCalledTimes(1)
  } finally {
    erros.mockRestore()
  }
  for (const tabela of ['provas', 'entregas_de_visitante', 'sessoes']) expect(await contar(tabela)).toBe(tabela === quebrada ? 1 : 0)
})
