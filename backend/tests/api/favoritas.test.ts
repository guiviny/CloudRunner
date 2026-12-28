import { describe, expect, it } from 'vitest'
import { chamar, entrar, env, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('favoritas', () => {
  const editada = {
    topico: 'Tecnologia e serviços em nuvem', enunciado: 'Editada',
    alternativas: [{ texto: 'certa', correta: true }, { texto: 'errada', correta: false }],
  }
  const marcar = async (id: number | string, cookie?: string) => (await chamar('PUT', `/favoritas/${id}`, undefined, cookie)).status
  const desmarcar = async (id: number | string, cookie?: string) => (await chamar('DELETE', `/favoritas/${id}`, undefined, cookie)).status
  const listar = async (cookie: string) => (await chamar('GET', '/favoritas', undefined, cookie)).corpo.questoes
  const ids = async (cookie: string) => (await listar(cookie)).map((q: any) => q.id)
  const datar = (id: number, data: number) =>
    env.DB.prepare('UPDATE favoritas SET criada_em = ? WHERE questao_id = ?').bind(data, id).run()
  const gravadas = async () =>
    (await env.DB.prepare('SELECT questao_id, criada_em FROM favoritas ORDER BY questao_id').all()).results

  it('marca, lista das mais recentes para as antigas e desmarca', async () => {
    const [a, b, c] = (await semear({ S3: 3 })) as [number, number, number]
    const aluno = await entrar('ana@x.test')
    expect(await listar(aluno)).toEqual([])
    for (const id of [a, b, c]) expect(await marcar(id, aluno)).toBe(204)

    await datar(a, 3000)
    await datar(b, 1000)
    await datar(c, 2000)
    expect(await ids(aluno)).toEqual([a, c, b])
    await datar(b, 2000) // empate: o maior id vem antes
    expect(await ids(aluno)).toEqual([a, c, b])
    await datar(a, 2000)
    expect(await ids(aluno)).toEqual([c, b, a])

    expect(await desmarcar(c, aluno)).toBe(204)
    expect(await desmarcar(c, aluno)).toBe(204)
    expect(await desmarcar(9999, aluno)).toBe(204)
    expect(await ids(aluno)).toEqual([b, a])
  })

  it('não mostra gabarito nem explicação', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const aluno = await entrar('ana@x.test')
    await marcar(id, aluno)
    expect(await listar(aluno)).toEqual([{ id, topico: 'S3', enunciado: 'S3 0' }])
  })

  it('marcar de novo não duplica nem muda a data', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const aluno = await entrar('ana@x.test')
    await marcar(id, aluno)
    await datar(id, 1000)
    expect(await marcar(id, aluno)).toBe(204)
    expect(await gravadas()).toEqual([{ questao_id: id, criada_em: 1000 }])
  })

  it('exige login', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    expect((await chamar('GET', '/favoritas')).status).toBe(401)
    expect(await marcar(id)).toBe(401)
    expect(await desmarcar(id)).toBe(401)
    expect(await gravadas()).toEqual([])
  })

  it('recusa id inválido e questão inexistente', async () => {
    const aluno = await entrar('ana@x.test')
    for (const id of ['abc', '0', '-1', '1.5']) {
      expect(await marcar(id, aluno)).toBe(400)
      expect(await desmarcar(id, aluno)).toBe(400)
    }
    const r = await chamar('PUT', '/favoritas/9999', undefined, aluno)
    expect([r.status, r.corpo.erro]).toEqual([404, { codigo: 'nao_encontrado', mensagem: 'Questão não encontrada' }])
  })

  it('cada aluno só vê e muda as suas', async () => {
    const [a, b] = (await semear({ S3: 2 })) as [number, number]
    const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
    await marcar(a, ana)
    await marcar(a, bia)
    await marcar(b, bia)
    expect(await ids(ana)).toEqual([a])
    await desmarcar(b, ana)
    await desmarcar(a, ana)
    expect(await ids(ana)).toEqual([])
    expect((await ids(bia)).sort()).toEqual([a, b])
  })

  it('questão desativada some da lista e não pode ser marcada', async () => {
    const [a, b] = (await semear({ S3: 2 })) as [number, number]
    const [aluno, admin] = [await entrar('ana@x.test'), await entrar('admin@escola.test')]
    await marcar(a, aluno)
    await marcar(b, aluno)
    expect((await chamar('DELETE', `/admin/questoes/${a}`, undefined, admin)).status).toBe(204)
    expect(await ids(aluno)).toEqual([b])
    expect(await marcar(a, aluno)).toBe(404) // mesmo já tendo sido favorita
    expect(await marcar(a, admin)).toBe(404)
  })

  it('editar a questão mantém a favorita de todos, com o novo id e a mesma data', async () => {
    const [a, b] = (await semear({ S3: 2 })) as [number, number]
    const [ana, bia, admin] = [await entrar('ana@x.test'), await entrar('bia@x.test'), await entrar('admin@escola.test')]
    await marcar(a, ana)
    await marcar(b, ana)
    await marcar(a, bia)
    await datar(a, 1000)
    await datar(b, 2000)
    const { id: nova } = (await chamar('PUT', `/admin/questoes/${a}`, editada, admin)).corpo
    expect(nova).not.toBe(a)
    expect(await listar(ana)).toEqual([
      { id: b, topico: 'S3', enunciado: 'S3 1' },
      { id: nova, topico: 'Tecnologia e serviços em nuvem', enunciado: 'Editada' },
    ])
    expect(await ids(bia)).toEqual([nova])
    expect(await gravadas()).toEqual([
      { questao_id: b, criada_em: 2000 },
      { questao_id: nova, criada_em: 1000 },
      { questao_id: nova, criada_em: 1000 },
    ])
  })

  it('editar questão inexistente ou desativada não mexe nas favoritas', async () => {
    const [a, b] = (await semear({ S3: 2 })) as [number, number]
    const [aluno, admin] = [await entrar('ana@x.test'), await entrar('admin@escola.test')]
    await marcar(a, aluno)
    await marcar(b, aluno)
    await chamar('DELETE', `/admin/questoes/${a}`, undefined, admin)
    const antes = await gravadas()
    expect(antes).toHaveLength(2)
    for (const id of [a, 9999]) expect((await chamar('PUT', `/admin/questoes/${id}`, editada, admin)).status).toBe(404)
    expect(await gravadas()).toEqual(antes)
    expect(await ids(aluno)).toEqual([b])
  })

  it('excluir a conta apaga só as favoritas dela', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
    await marcar(id, ana)
    await marcar(id, bia)
    expect((await chamar('DELETE', '/eu', undefined, ana)).status).toBe(204)
    expect(await gravadas()).toHaveLength(1)
    expect(await ids(bia)).toEqual([id])
  })
})
