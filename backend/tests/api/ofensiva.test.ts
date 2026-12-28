import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { app, chamar, entrar, env, fazerProva, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

const HOJE = '2026-12-27'
const irPara = (instante: string) => vi.setSystemTime(new Date(instante))

describe('ofensiva', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    irPara(`${HOJE}T15:00:00Z`)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const obter = async (cookie: string) => (await chamar('GET', '/ofensiva', undefined, cookie)).corpo
  const treinar = (questaoId: number, cookie: string, alternativas = ['a']) =>
    chamar('POST', '/estudo/respostas', { questaoId, alternativas }, cookie)
  const gravadas = async () => (await env.DB.prepare('SELECT dia, respostas FROM atividade_diaria ORDER BY dia').all()).results
  const gravar = (email: string, dia: string, quantidade: number) =>
    env.DB.prepare('INSERT INTO atividade_diaria SELECT id, ?, ? FROM usuarios WHERE email = ?').bind(dia, quantidade, email).run()

  it('exige login', async () => {
    expect((await chamar('GET', '/ofensiva')).status).toBe(401)
  })

  it('começa zerada e nunca é guardada em cache', async () => {
    const aluno = await entrar('ana@x.test')
    expect(await obter(aluno)).toEqual({ hoje: HOJE, atual: 0, recorde: 0, respondeuHoje: false, dias: [] })
    const r = await app.request('https://app.test/api/ofensiva', { headers: { cookie: aluno } }, env)
    expect([r.status, r.headers.get('cache-control')]).toEqual([200, 'private, no-store'])
  })

  it('soma treino e prova no mesmo dia, inclusive a questão refeita e a errada', async () => {
    const [id] = (await semear({ S3: 5 })) as [number]
    const aluno = await entrar('ana@x.test')
    await treinar(id, aluno)
    await treinar(id, aluno, ['b'])
    expect((await fazerProva(aluno, 5, 3)).status).toBe(200) // 2 em branco
    expect(await obter(aluno)).toEqual({
      hoje: HOJE, atual: 1, recorde: 1, respondeuHoje: true, dias: [{ dia: HOJE, respostas: 5 }],
    })
  })

  it('conta as respostas erradas da prova', async () => {
    await semear({ S3: 2 })
    const aluno = await entrar('ana@x.test')
    const { id, questoes } = (await chamar('POST', '/provas', { quantidade: 2 }, aluno)).corpo
    const erradas = questoes.map((q: any) => ({
      questaoId: q.id, alternativas: [q.alternativas.find((a: any) => a.texto !== 'certa').id],
    }))
    const r = await chamar('POST', `/provas/${id}/finalizar`, { respostas: erradas }, aluno)
    expect(r.corpo.acertos).toBe(0)
    expect((await obter(aluno)).dias).toEqual([{ dia: HOJE, respostas: 2 }])
  })

  it('treino e prova em branco não geram dia', async () => {
    const [id] = (await semear({ S3: 3 })) as [number]
    const aluno = await entrar('ana@x.test')
    expect((await treinar(id, aluno, [])).status).toBe(200)
    expect((await fazerProva(aluno, 3, 0)).status).toBe(200)
    expect(await gravadas()).toEqual([])
  })

  it('entrega duplicada não soma de novo, nem ao mesmo tempo', async () => {
    await semear({ S3: 3 })
    const aluno = await entrar('ana@x.test')
    const { id, questoes } = (await chamar('POST', '/provas', { quantidade: 3 }, aluno)).corpo
    const entregar = async () => (await chamar('POST', `/provas/${id}/finalizar`, { respostas: respostas(questoes) }, aluno)).status
    expect((await Promise.all([entregar(), entregar()])).sort()).toEqual([200, 409])
    expect(await entregar()).toBe(409)
    expect(await gravadas()).toEqual([{ dia: HOJE, respostas: 3 }])
  })

  it('não perde respostas simultâneas', async () => {
    const ids = await semear({ S3: 5 })
    const aluno = await entrar('ana@x.test')
    await Promise.all(ids.map(id => treinar(id, aluno)))
    expect(await gravadas()).toEqual([{ dia: HOJE, respostas: 5 }])
  })

  it('o dia vira à meia-noite de Brasília, e a prova conta no dia da entrega', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const aluno = await entrar('ana@x.test')
    irPara('2026-12-28T02:58:00Z')
    await treinar(id, aluno)
    const prova = (await chamar('POST', '/provas', { quantidade: 1 }, aluno)).corpo
    irPara('2026-12-28T03:00:00Z')
    expect(await obter(aluno)).toMatchObject({ hoje: '2026-12-28', atual: 1, respondeuHoje: false })
    await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes) }, aluno)
    expect(await obter(aluno)).toEqual({
      hoje: '2026-12-28', atual: 2, recorde: 2, respondeuHoje: true,
      dias: [{ dia: HOJE, respostas: 1 }, { dia: '2026-12-28', respostas: 1 }],
    })
  })

  it('separa por aluno, e visitante não gera nada', async () => {
    const [id] = (await semear({ S3: 3 })) as [number]
    const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
    expect((await fazerProva(undefined, 3, 3)).status).toBe(200)
    expect(await gravadas()).toEqual([])
    await treinar(id, ana)
    expect(await obter(ana)).toMatchObject({ atual: 1, dias: [{ dia: HOJE, respostas: 1 }] })
    expect(await obter(bia)).toMatchObject({ atual: 0, dias: [] })
  })

  it('dias fora da janela não vêm, mas contam no recorde', async () => {
    const aluno = await entrar('ana@x.test')
    for (const dia of ['2025-12-20', '2025-12-21', '2025-12-22', '2026-12-26']) await gravar('ana@x.test', dia, 4)
    expect(await obter(aluno)).toEqual({
      hoje: HOJE, atual: 1, recorde: 3, respondeuHoje: false,
      dias: [{ dia: '2025-12-22', respostas: 4 }, { dia: '2026-12-26', respostas: 4 }],
    })
  })

  it('excluir a conta apaga só a atividade dela', async () => {
    const [ana] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
    await gravar('ana@x.test', HOJE, 1)
    await gravar('bia@x.test', HOJE, 2)
    expect((await chamar('DELETE', '/eu', undefined, ana)).status).toBe(204)
    expect(await gravadas()).toEqual([{ dia: HOJE, respostas: 2 }])
  })

  it('falha ao gravar a atividade não tira a correção do aluno', async () => {
    const [id] = (await semear({ S3: 2 })) as [number]
    const aluno = await entrar('ana@x.test')
    await env.DB.prepare('DROP TABLE atividade_diaria').run()
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect((await treinar(id, aluno)).status).toBe(200)
    expect((await fazerProva(aluno, 2, 2)).corpo.acertos).toBe(2)
    expect(erro).toHaveBeenCalledTimes(2)
  })
})
