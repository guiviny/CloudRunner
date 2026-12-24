import { describe, expect, it } from 'vitest'
import { chamar, entrar, env, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('dificuldade', () => {
  const sortear = async () => (await chamar('GET', '/estudo/questoes?quantidade=1')).corpo.questoes[0]
  const totais = () => env.DB.prepare('SELECT responderam, acertaram FROM questoes').first()
  const responder = async (cookie: string | undefined, certo: boolean) => {
    const q = await sortear()
    const [certa] = respostas([q])
    const errada = q.alternativas.find((a: any) => a.texto !== 'certa').id
    return chamar('POST', '/estudo/respostas', certo ? certa : { questaoId: q.id, alternativas: [errada] }, cookie)
  }

  it('aparece quando alunos suficientes respondem', async () => {
    await semear({ S3: 1 })
    const admin = await entrar('admin@escola.test')
    for (const [i, certo] of [true, true, false, false].entries()) await responder(await entrar(`a${i}@x.test`), certo)
    expect((await sortear()).dificuldade).toBeNull()
    await responder(await entrar('a4@x.test'), false)
    expect((await sortear()).dificuldade).toBe('media') // 2 de 5
    await responder(await entrar('a5@x.test'), false)
    expect((await sortear()).dificuldade).toBe('dificil') // 2 de 6
    expect((await chamar('GET', '/admin/questoes', undefined, admin)).corpo.questoes[0].dificuldade).toBe('dificil')
  })

  it('conta só a primeira resposta de cada aluno, no estudo ou na prova', async () => {
    await semear({ S3: 1 })
    const ana = await entrar('ana@x.test')
    await responder(ana, false)
    await responder(ana, true)
    const prova = (await chamar('POST', '/provas', { quantidade: 1 }, ana)).corpo
    await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes) }, ana)
    expect(await totais()).toEqual({ responderam: 1, acertaram: 0 })
  })

  it('conta a prova, mas não questões em branco nem visitantes', async () => {
    await semear({ S3: 1 })
    const fazer = async (cookie: string | undefined, acertos: number) => {
      const prova = (await chamar('POST', '/provas', { quantidade: 1 }, cookie)).corpo
      return chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes, acertos) }, cookie)
    }
    const ana = await entrar('ana@x.test')
    await responder(undefined, true)
    await fazer(undefined, 1)
    await fazer(ana, 0)
    expect(await totais()).toEqual({ responderam: 0, acertaram: 0 })
    await fazer(ana, 1)
    expect(await totais()).toEqual({ responderam: 1, acertaram: 1 })
  })

  it('o resultado da prova diz quantos alunos acertam, e o sorteio não', async () => {
    await semear({ S3: 1 })
    const finalizar = async () => {
      const prova = (await chamar('POST', '/provas', { quantidade: 1 })).corpo
      expect(prova.questoes[0]).not.toHaveProperty('percentualDeAcerto')
      return (await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [] })).corpo.questoes[0].percentualDeAcerto
    }
    expect(await finalizar()).toBeNull()
    for (const [i, certo] of [true, true, true, true, false].entries()) await responder(await entrar(`a${i}@x.test`), certo)
    expect(await finalizar()).toBe(80)
  })

  it('excluir a conta apaga as respostas, mas mantém os totais', async () => {
    await semear({ S3: 1 })
    const ana = await entrar('ana@x.test')
    await responder(ana, true)
    await chamar('DELETE', '/eu', undefined, ana)
    expect(await env.DB.prepare('SELECT COUNT(*) n FROM primeiras_respostas').first('n')).toBe(0)
    expect(await totais()).toEqual({ responderam: 1, acertaram: 1 })
  })
})
