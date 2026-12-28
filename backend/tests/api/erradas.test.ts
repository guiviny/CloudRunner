import { describe, expect, it } from 'vitest'
import { chamar, entrar, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('questões erradas', () => {
  const listar = async (cookie: string, filtro = '') => (await chamar('GET', `/estudo/erradas${filtro}`, undefined, cookie)).corpo
  const ids = async (cookie: string, filtro = '') => (await listar(cookie, filtro)).questoes.map((q: any) => q.id)
  const sortear = async () => (await chamar('GET', '/estudo/questoes?quantidade=65')).corpo.questoes
  const responder = async (cookie: string, id: number, certo: boolean) => {
    const q = (await sortear()).find((q: any) => q.id === id)
    const errada = { questaoId: id, alternativas: [q.alternativas.find((a: any) => a.texto !== 'certa').id] }
    return chamar('POST', '/estudo/respostas', certo ? respostas([q])[0] : errada, cookie)
  }

  it('lista sem gabarito, até o aluno acertar', async () => {
    const [a, b] = (await semear({ S3: 3 })) as [number, number]
    const ana = await entrar('ana@x.test')
    expect(await listar(ana)).toEqual({ questoes: [], total: 0, pagina: 1, paginas: 0 })
    await responder(ana, a, false)
    await responder(ana, b, true)

    const r = await chamar('GET', '/estudo/erradas', undefined, ana)
    expect(r.corpo).toMatchObject({ total: 1, questoes: [{ id: a, topico: 'S3', enunciado: 'S3 0' }] })
    expect(r.texto).not.toContain('corretas"')
    expect(r.texto).not.toContain('explicacao')

    await responder(ana, a, true)
    expect(await ids(ana)).toEqual([])
    await responder(ana, b, false)
    expect(await ids(ana)).toEqual([b])
  })

  it('inclui os erros da prova, mas não as em branco', async () => {
    await semear({ S3: 2 })
    const ana = await entrar('ana@x.test')
    const prova = (await chamar('POST', '/provas', { quantidade: 2 }, ana)).corpo
    const [q] = prova.questoes
    const errada = q.alternativas.find((a: any) => a.texto !== 'certa').id
    await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [{ questaoId: q.id, alternativas: [errada] }] }, ana)
    expect(await ids(ana)).toEqual([q.id])
  })

  it('exige login e separa por aluno', async () => {
    const [a] = (await semear({ S3: 1 })) as [number]
    const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
    await responder(ana, a, false)
    expect(await ids(bia)).toEqual([])
    expect((await chamar('GET', '/estudo/erradas')).status).toBe(401)
    expect((await chamar('GET', '/estudo/erradas?pagina=0', undefined, ana)).status).toBe(400)
  })

  it('pagina, filtra por tópico e esconde as desativadas', async () => {
    const todas = await semear({ EC2: 21, S3: 2 })
    const [ana, admin] = [await entrar('ana@x.test'), await entrar('admin@escola.test')]
    for (const id of todas) await responder(ana, id, false)
    expect(await listar(ana)).toMatchObject({ total: 23, pagina: 1, paginas: 2 })
    expect([...(await ids(ana)), ...(await ids(ana, '?pagina=2'))]).toEqual(todas)
    expect(await ids(ana, '?topico=S3')).toEqual(todas.slice(21))

    await chamar('DELETE', `/admin/questoes/${todas[21]}`, undefined, admin)
    expect(await listar(ana, '?topico=S3')).toMatchObject({ total: 1, questoes: [{ id: todas[22] }] })
  })
})
