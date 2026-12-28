import { describe, expect, it } from 'vitest'
import { chamar, entrar, env, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

const ADMIN = 'admin@escola.test'
const editada = {
  topico: 'Tecnologia e serviços em nuvem', enunciado: 'Editada',
  alternativas: [{ texto: 'certa', correta: true }, { texto: 'errada', correta: false }],
}

describe('reportes', () => {
  const reportar = (id: number | string, cookie?: string, corpo: unknown = { motivo: 'gabarito' }) =>
    chamar('PUT', `/reportes/${id}`, corpo, cookie)
  const listar = async (cookie: string, pagina = 1) => (await chamar('GET', `/admin/reportes?pagina=${pagina}`, undefined, cookie)).corpo
  const encerrar = (reportes: unknown, cookie?: string) => chamar('POST', '/admin/reportes/encerrar', { reportes }, cookie)
  const ids = async (cookie: string) => (await listar(cookie)).questoes.map((q: any) => q.questao.id)
  const gravados = async () => (await env.DB.prepare('SELECT * FROM reportes ORDER BY id').all()).results
  const datar = (questaoId: number, data: number) =>
    env.DB.prepare('UPDATE reportes SET criado_em = ? WHERE questao_id = ?').bind(data, questaoId).run()

  it('o aluno reporta e a equipe vê a questão, o motivo e o apelido, sem o e-mail', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const [aluno, admin] = [await entrar('ana@x.test|Ana Lima'), await entrar(ADMIN)]
    expect(await listar(admin)).toEqual({ questoes: [], total: 0, pagina: 1, paginas: 0 })

    expect((await reportar(id, aluno, { motivo: 'escrita', comentario: ' falta um acento ' })).status).toBe(204)
    const r = await chamar('GET', '/admin/reportes', undefined, admin)
    expect(r.corpo).toMatchObject({ total: 1, pagina: 1, paginas: 1 })
    const [{ questao, reportes }] = r.corpo.questoes
    expect(questao).toMatchObject({ id, topico: 'S3', enunciado: 'S3 0', explicacao: 'porque sim' })
    expect(questao.corretas).toHaveLength(1)
    expect(reportes).toEqual([
      { id: expect.any(Number), motivo: 'escrita', comentario: 'falta um acento', autor: 'Ana L.', criadoEm: expect.any(Number) },
    ])
    expect(r.texto).not.toContain('ana@x.test')
  })

  it('exige login para reportar e ser da equipe para ver e encerrar', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const aluno = await entrar('ana@x.test')
    expect((await reportar(id)).status).toBe(401)
    expect(await gravados()).toEqual([])

    await reportar(id, aluno)
    const [{ id: reporte }] = (await gravados()) as [{ id: number }]
    for (const [cookie, status] of [[undefined, 401], [aluno, 403]] as const) {
      expect((await chamar('GET', '/admin/reportes', undefined, cookie)).status).toBe(status)
      expect((await encerrar([reporte], cookie)).status).toBe(status)
    }
    expect(await gravados()).toMatchObject([{ resolvido_em: null }])
  })

  it('recusa dados inválidos', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const [aluno, admin] = [await entrar('ana@x.test'), await entrar(ADMIN)]
    for (const corpo of [{}, { motivo: 'xyz' }, { motivo: 'outro' }, { motivo: 'outro', comentario: '  ' }, { motivo: 'gabarito', comentario: 'a'.repeat(1001) }])
      expect((await reportar(id, aluno, corpo)).status).toBe(400)
    for (const invalido of ['abc', '0', '1.5']) expect((await reportar(invalido, aluno)).status).toBe(400)
    for (const lista of [undefined, [], ['a'], [0]]) expect((await encerrar(lista, admin)).status).toBe(400)
    expect((await chamar('GET', '/admin/reportes?pagina=0', undefined, admin)).status).toBe(400)
    expect(await gravados()).toEqual([])
  })

  it('reportar de novo substitui o anterior', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const aluno = await entrar('ana@x.test')
    await reportar(id, aluno, { motivo: 'gabarito', comentario: 'primeiro' })
    await datar(id, 1000)
    expect((await reportar(id, aluno, { motivo: 'enunciado' })).status).toBe(204)
    const linhas = await gravados()
    expect(linhas).toMatchObject([{ motivo: 'enunciado', comentario: '' }])
    expect(linhas[0]!.criado_em).toBeGreaterThan(1000)
  })

  it('agrupa por questão, das mais reportadas para as menos e, no empate, da que espera há mais tempo', async () => {
    const [a, b, c] = (await semear({ S3: 3 })) as [number, number, number]
    const [ana, bia, admin] = [await entrar('ana@x.test|Ana'), await entrar('bia@x.test|Bia'), await entrar(ADMIN)]
    for (const id of [a, b, c]) await reportar(id, ana)
    await datar(a, 3000)
    await datar(b, 1000)
    await datar(c, 5000)
    await reportar(c, bia)
    const { questoes, total } = await listar(admin)
    expect(total).toBe(3)
    expect(questoes.map((q: any) => q.questao.id)).toEqual([c, b, a])
    expect(questoes[0].reportes.map((r: any) => r.autor)).toEqual(['Bia', 'Ana']) // o mais recente primeiro
  })

  it('mostra 20 questões por página', async () => {
    const todas = await semear({ S3: 21 })
    const [aluno, admin] = [await entrar('ana@x.test'), await entrar(ADMIN)]
    for (const id of todas) await reportar(id, aluno)
    const [primeira, segunda] = [await listar(admin), await listar(admin, 2)]
    expect(primeira).toMatchObject({ total: 21, pagina: 1, paginas: 2 })
    expect([primeira.questoes.length, segunda.questoes.length]).toEqual([20, 1])
    const vistas = [...primeira.questoes, ...segunda.questoes].map((q: any) => q.questao.id)
    expect(vistas.sort((x, y) => x - y)).toEqual(todas)
  })

  it('encerra só os reportes pedidos, e quem reportou não reabre', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const [ana, bia, admin] = [await entrar('ana@x.test|Ana'), await entrar('bia@x.test|Bia'), await entrar(ADMIN)]
    await reportar(id, ana)
    const visto = (await listar(admin)).questoes[0].reportes[0].id
    await reportar(id, bia) // chegou depois de a tela abrir
    expect((await encerrar([visto, 9999], admin)).status).toBe(204)
    expect((await encerrar([visto], admin)).status).toBe(204)
    expect((await listar(admin)).questoes[0].reportes.map((r: any) => r.autor)).toEqual(['Bia'])

    const r = await reportar(id, ana, { motivo: 'escrita' })
    expect([r.status, r.corpo.erro]).toEqual([409, { codigo: 'conflito', mensagem: 'A equipe já analisou seu reporte desta questão' }])
    expect((await gravados())[0]).toMatchObject({ motivo: 'gabarito' })
  })

  it('editar ou desativar a questão encerra os reportes dela, e a versão nova pode ser reportada', async () => {
    const [a, b, c] = (await semear({ S3: 3 })) as [number, number, number]
    const [aluno, admin] = [await entrar('ana@x.test'), await entrar(ADMIN)]
    for (const id of [a, b, c]) await reportar(id, aluno)
    const { id: nova } = (await chamar('PUT', `/admin/questoes/${a}`, editada, admin)).corpo
    await chamar('DELETE', `/admin/questoes/${b}`, undefined, admin)
    expect(await listar(admin)).toMatchObject({ total: 1, questoes: [{ questao: { id: c } }] })

    for (const id of [a, b, 9999]) {
      const r = await reportar(id, aluno)
      expect([r.status, r.corpo.erro.mensagem]).toEqual([404, 'Esta questão já foi alterada ou retirada'])
    }
    expect((await reportar(nova, aluno)).status).toBe(204)
    expect((await ids(admin)).sort()).toEqual([c, nova].sort())
  })

  it('excluir a conta apaga só os reportes dela', async () => {
    const [id] = (await semear({ S3: 1 })) as [number]
    const [ana, bia, admin] = [await entrar('ana@x.test|Ana'), await entrar('bia@x.test|Bia'), await entrar(ADMIN)]
    await reportar(id, ana)
    await reportar(id, bia)
    expect((await chamar('DELETE', '/eu', undefined, ana)).status).toBe(204)
    expect((await listar(admin)).questoes[0].reportes.map((r: any) => r.autor)).toEqual(['Bia'])
  })
})
