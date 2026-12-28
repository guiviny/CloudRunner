import { describe, expect, it } from 'vitest'
import { app, chamar, entrar, env, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('acerto por tópico', () => {
  const obter = async (cookie: string) => (await chamar('GET', '/estudo/desempenho', undefined, cookie)).corpo.topicos
  const errada = (q: any) => ({ questaoId: q.id, alternativas: [q.alternativas.find((a: any) => a.texto !== 'certa').id] })
  const responder = async (cookie: string, id: number, certo: boolean) => {
    const q = (await chamar('GET', '/estudo/questoes?quantidade=65')).corpo.questoes.find((q: any) => q.id === id)
    expect((await chamar('POST', '/estudo/respostas', certo ? respostas([q])[0] : errada(q), cookie)).status).toBe(200)
  }

  it('exige login', async () => {
    expect((await chamar('GET', '/estudo/desempenho')).status).toBe(401)
  })

  it('começa com todos os tópicos sem respostas e nunca é guardado em cache', async () => {
    const ana = await entrar('ana@x.test')
    expect(await obter(ana)).toEqual([])
    await semear({ S3: 2, EC2: 1 })
    expect(await obter(ana)).toEqual([
      { topico: 'EC2', questoes: 1, respondidas: 0, acertos: 0, percentual: null },
      { topico: 'S3', questoes: 2, respondidas: 0, acertos: 0, percentual: null },
    ])
    const r = await app.request('https://app.test/api/estudo/desempenho', { headers: { cookie: ana } }, env)
    expect(r.headers.get('cache-control')).toBe('private, no-store')
  })

  it('traz primeiro o tópico com menor acerto', async () => {
    const [s1, s2, s3, e1, e2] = (await semear({ S3: 3, EC2: 2, VPC: 1 })) as [number, number, number, number, number]
    const ana = await entrar('ana@x.test')
    for (const [id, certo] of [[s1, true], [s2, true], [s3, false], [e1, true], [e2, false]] as const) await responder(ana, id, certo)
    expect(await obter(ana)).toEqual([
      { topico: 'EC2', questoes: 2, respondidas: 2, acertos: 1, percentual: 50 },
      { topico: 'S3', questoes: 3, respondidas: 3, acertos: 2, percentual: 67 },
      { topico: 'VPC', questoes: 1, respondidas: 0, acertos: 0, percentual: null },
    ])
  })

  it('conta cada questão uma vez, pela resposta mais recente', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const ana = await entrar('ana@x.test')
    await responder(ana, id, false)
    expect(await obter(ana)).toMatchObject([{ respondidas: 1, percentual: 0 }])
    await responder(ana, id, true)
    expect(await obter(ana)).toMatchObject([{ respondidas: 1, percentual: 100 }])
    await responder(ana, id, false)
    expect(await obter(ana)).toMatchObject([{ respondidas: 1, percentual: 0 }])
  })

  it('soma a prova ao estudo, sem as em branco', async () => {
    const [id] = (await semear({ S3: 4 })) as [number]
    const ana = await entrar('ana@x.test')
    await responder(ana, id, true)
    const prova = (await chamar('POST', '/provas', { quantidade: 4 }, ana)).corpo
    const [certa, erro] = prova.questoes.filter((q: any) => q.id !== id)
    await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [...respostas([certa]), errada(erro)] }, ana)
    expect(await obter(ana)).toEqual([{ topico: 'S3', questoes: 4, respondidas: 3, acertos: 2, percentual: 67 }])
  })

  it('separa por aluno e deixa de fora as questões desativadas', async () => {
    const [s1, s2, e1] = (await semear({ S3: 2, EC2: 1 })) as [number, number, number]
    const [ana, bia, admin] = [await entrar('ana@x.test'), await entrar('bia@x.test'), await entrar('admin@escola.test')]
    await responder(ana, s1, true)
    await responder(ana, s2, false)
    await responder(bia, s1, false)
    for (const id of [s2, e1]) await chamar('DELETE', `/admin/questoes/${id}`, undefined, admin)
    expect(await obter(ana)).toEqual([{ topico: 'S3', questoes: 1, respondidas: 1, acertos: 1, percentual: 100 }])
    expect(await obter(bia)).toEqual([{ topico: 'S3', questoes: 1, respondidas: 1, acertos: 0, percentual: 0 }])
  })
})
