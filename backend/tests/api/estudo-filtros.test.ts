import { describe, expect, it } from 'vitest'
import { chamar, entrar, env, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

const buscar = (filtro: string, cookie?: string, quantidade = 65) =>
  chamar('GET', `/estudo/questoes?quantidade=${quantidade}${filtro}`, undefined, cookie)

/** Enunciados devolvidos, em ordem: "S3 0", "S3 1"... */
async function enunciados(filtro: string, cookie?: string): Promise<string[]> {
  const r = await buscar(filtro, cookie)
  expect(r.status).toBe(200)
  return r.corpo.questoes.map((q: any) => q.enunciado).sort()
}
const erradas = (cookie: string) => enunciados('&apenas=erradas', cookie)
const ineditas = (cookie: string) => enunciados('&apenas=ineditas', cookie)

const idDe = async (enunciado: string) =>
  (await env.DB.prepare('SELECT id FROM questoes WHERE enunciado = ? AND ativa = 1').bind(enunciado).first<number>('id'))!

type Resposta = 'certa' | 'errada' | 'branco'

async function montar(id: number, resposta: Resposta) {
  const q = await env.DB.prepare('SELECT alternativas, corretas FROM questoes WHERE id = ?').bind(id).first<any>()
  const corretas: string[] = JSON.parse(q.corretas)
  const errada = JSON.parse(q.alternativas).find((a: any) => !corretas.includes(a.id)).id
  return { questaoId: id, alternativas: { certa: corretas, errada: [errada], branco: [] }[resposta] }
}

async function responder(cookie: string, enunciado: string, resposta: Resposta) {
  const r = await chamar('POST', '/estudo/respostas', await montar(await idDe(enunciado), resposta), cookie)
  expect(r.status).toBe(200)
}

/** Faz uma prova com todas as questões do banco, respondendo cada uma como pedido. As omitidas nem são enviadas. */
async function fazerProva(cookie: string, plano: Record<string, Resposta>) {
  const total = (await env.DB.prepare('SELECT COUNT(*) n FROM questoes WHERE ativa = 1').first<number>('n'))!
  const prova = (await chamar('POST', '/provas', { quantidade: total }, cookie)).corpo
  expect(prova.questoes).toHaveLength(total)
  const respostas = await Promise.all(Object.entries(plano).map(async ([e, r]) => montar(await idDe(e), r)))
  const r = await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas }, cookie)
  expect(r.status).toBe(200)
  return r.corpo
}

const definirTotais = (enunciado: string, acertaram: number, responderam: number) =>
  env.DB.prepare('UPDATE questoes SET responderam = ?, acertaram = ? WHERE enunciado = ?').bind(responderam, acertaram, enunciado).run()

const totais = (enunciado: string) =>
  env.DB.prepare('SELECT responderam, acertaram FROM questoes WHERE enunciado = ?').bind(enunciado).first()

async function favoritar(email: string, enunciado: string) {
  const { meta } = await env.DB
    .prepare('INSERT INTO favoritas (usuario_id, questao_id, criada_em) SELECT id, ?, ? FROM usuarios WHERE email = ?')
    .bind(await idDe(enunciado), Date.now(), email)
    .run()
  expect(meta.changes).toBeGreaterThan(0)
}

describe('filtro apenas', () => {
  it('exige login e recusa valor inválido', async () => {
    await semear({ S3: 1 })
    const ana = await entrar('ana@x.test')
    for (const situacao of ['erradas', 'ineditas', 'favoritas']) {
      expect((await buscar(`&apenas=${situacao}`)).status).toBe(401)
      expect((await buscar(`&apenas=${situacao}`, ana)).status).toBe(200)
    }
    for (const valor of ['certas', 'ERRADAS', '']) expect((await buscar(`&apenas=${valor}`, ana)).status).toBe(400)
  })

  it('devolve lista vazia quando nada serve', async () => {
    await semear({ S3: 1 })
    const ana = await entrar('ana@x.test')
    for (const filtro of ['&apenas=erradas', '&apenas=favoritas', '&dificuldade=facil', '&topico=Nenhum&apenas=ineditas'])
      expect(await buscar(filtro, ana)).toMatchObject({ status: 200, corpo: { questoes: [] } })
    await responder(ana, 'S3 0', 'certa')
    expect(await ineditas(ana)).toEqual([])
  })

  it('respeita a quantidade e continua sem gabarito', async () => {
    await semear({ S3: 5 })
    const r = await buscar('&apenas=ineditas', await entrar('ana@x.test'), 2)
    expect(r.corpo.questoes).toHaveLength(2)
    expect(r.texto).not.toContain('corretas"')
    expect(r.texto).not.toContain('explicacao')
  })
})

describe('erradas e inéditas', () => {
  it('vale a última resposta: acertar tira das erradas, errar de novo devolve', async () => {
    await semear({ S3: 2 })
    const ana = await entrar('ana@x.test')
    for (const [resposta, esperado] of [
      ['errada', ['S3 0']], ['certa', []], ['errada', ['S3 0']], ['errada', ['S3 0']], ['certa', []],
    ] as const) {
      await responder(ana, 'S3 0', resposta)
      expect(await erradas(ana)).toEqual(esperado)
      expect(await ineditas(ana)).toEqual(['S3 1'])
    }
  })

  it('errar depois de ter acertado de primeira também conta', async () => {
    await semear({ S3: 1 })
    const ana = await entrar('ana@x.test')
    await responder(ana, 'S3 0', 'certa')
    expect(await erradas(ana)).toEqual([])
    await responder(ana, 'S3 0', 'errada')
    expect(await erradas(ana)).toEqual(['S3 0'])
  })

  it('no estudo, em branco não conta', async () => {
    await semear({ S3: 2 })
    const ana = await entrar('ana@x.test')
    await responder(ana, 'S3 0', 'branco')
    expect(await ineditas(ana)).toEqual(['S3 0', 'S3 1'])
    expect(await erradas(ana)).toEqual([])
    await responder(ana, 'S3 0', 'errada')
    await responder(ana, 'S3 0', 'branco')
    expect(await erradas(ana)).toEqual(['S3 0'])
    await responder(ana, 'S3 0', 'certa')
    await responder(ana, 'S3 0', 'branco')
    expect(await erradas(ana)).toEqual([])
    expect(await totais('S3 0')).toEqual({ responderam: 1, acertaram: 0 })
  })

  it('a prova registra em lote questões novas, já respondidas e em branco', async () => {
    await semear({ S3: 8 })
    const ana = await entrar('ana@x.test')
    await responder(ana, 'S3 0', 'errada')
    await responder(ana, 'S3 1', 'certa')
    await responder(ana, 'S3 2', 'errada')
    await responder(ana, 'S3 3', 'certa')
    const { acertos } = await fazerProva(ana, {
      'S3 0': 'certa', 'S3 1': 'errada', // já respondidas, mudam
      'S3 2': 'branco', // já respondida, fica como estava; a S3 3 nem é enviada
      'S3 4': 'certa', 'S3 5': 'errada', // novas
      'S3 6': 'branco', // continua inédita, como a S3 7
    })
    expect(acertos).toBe(2)
    expect(await erradas(ana)).toEqual(['S3 1', 'S3 2', 'S3 5'])
    expect(await ineditas(ana)).toEqual(['S3 6', 'S3 7'])
    // Os totais seguem a primeira resposta de cada questão
    expect(await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(i => totais(`S3 ${i}`)))).toEqual([
      { responderam: 1, acertaram: 0 }, { responderam: 1, acertaram: 1 }, { responderam: 1, acertaram: 0 }, { responderam: 1, acertaram: 1 },
      { responderam: 1, acertaram: 1 }, { responderam: 1, acertaram: 0 }, { responderam: 0, acertaram: 0 }, { responderam: 0, acertaram: 0 },
    ])
  })

  it('o estudo depois da prova também vale', async () => {
    await semear({ S3: 2 })
    const ana = await entrar('ana@x.test')
    await fazerProva(ana, { 'S3 0': 'errada', 'S3 1': 'certa' })
    await responder(ana, 'S3 0', 'certa')
    await responder(ana, 'S3 1', 'errada')
    expect(await erradas(ana)).toEqual(['S3 1'])
  })

  it('respostas anteriores à migração valem como a última', async () => {
    await semear({ S3: 3 })
    const ana = await entrar('ana@x.test')
    for (const [enunciado, acertou] of [['S3 0', 0], ['S3 1', 1]] as const)
      await env.DB.prepare('INSERT INTO primeiras_respostas (questao_id, usuario_id, acertou) SELECT ?, id, ? FROM usuarios').bind(await idDe(enunciado), acertou).run()
    expect(await erradas(ana)).toEqual(['S3 0'])
    expect(await ineditas(ana)).toEqual(['S3 2'])
    await responder(ana, 'S3 0', 'certa')
    await responder(ana, 'S3 1', 'errada')
    expect(await erradas(ana)).toEqual(['S3 1'])
  })

  it('um aluno não afeta o outro', async () => {
    await semear({ S3: 3 })
    const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
    await responder(ana, 'S3 0', 'errada')
    await responder(bia, 'S3 0', 'certa')
    await responder(bia, 'S3 1', 'errada')
    await favoritar('ana@x.test', 'S3 2')
    expect([await erradas(ana), await ineditas(ana)]).toEqual([['S3 0'], ['S3 1', 'S3 2']])
    expect([await erradas(bia), await ineditas(bia)]).toEqual([['S3 1'], ['S3 2']])
    expect(await enunciados('&apenas=favoritas', ana)).toEqual(['S3 2'])
    expect(await enunciados('&apenas=favoritas', bia)).toEqual([])
  })
})

describe('filtro de dificuldade', () => {
  /** Toda questão devolvida precisa trazer uma das dificuldades pedidas. */
  async function porDificuldade(...dificuldades: string[]) {
    const { status, corpo } = await buscar(dificuldades.map(d => `&dificuldade=${d}`).join(''))
    expect(status).toBe(200)
    for (const q of corpo.questoes) expect(dificuldades).toContain(q.dificuldade)
    return corpo.questoes.map((q: any) => q.enunciado).sort()
  }

  it('segue os limites, com arredondamento', async () => {
    await semear({ S3: 12 })
    const casos = [
      [139, 200], [694, 1000], // 69,5% vira 70; 69,4% vira 69
      [79, 200], [394, 1000], // 39,5% vira 40; 39,4% vira 39
      [70, 100], [69, 100], [40, 100], [39, 100],
      [5, 5], [0, 5],
      [2, 2], [0, 2], // poucos alunos: contam como médias
    ] as const
    for (const [i, [acertaram, responderam]] of casos.entries()) await definirTotais(`S3 ${i}`, acertaram, responderam)
    expect(await porDificuldade('facil')).toEqual(['S3 0', 'S3 4', 'S3 8'])
    expect(await porDificuldade('media')).toEqual(['S3 1', 'S3 10', 'S3 11', 'S3 2', 'S3 5', 'S3 6'])
    expect(await porDificuldade('dificil')).toEqual(['S3 3', 'S3 7', 'S3 9'])
    expect(await porDificuldade('facil', 'dificil')).toEqual(['S3 0', 'S3 3', 'S3 4', 'S3 7', 'S3 8', 'S3 9'])
    expect(await porDificuldade('facil', 'media', 'dificil')).toHaveLength(12)
  })

  it('o filtro concorda com a dificuldade mostrada em qualquer proporção', async () => {
    await semear({ S3: 60 })
    // Em torno de 39,5% e 69,5%, onde a conta do banco e a do código poderiam divergir
    const casos = [200, 400, 600, 1000, 1400].flatMap(n =>
      [0.395, 0.695].flatMap(p => [-2, -1, 0, 1, 2].map(d => [Math.round(n * p) + d, n] as const)),
    )
    for (const [i, [acertaram, responderam]] of casos.entries()) await definirTotais(`S3 ${i}`, acertaram, responderam)
    const mostrada = new Map<string, string | null>((await buscar('')).corpo.questoes.map((q: any) => [q.enunciado, q.dificuldade]))
    expect(mostrada.size).toBe(60)
    for (const d of ['facil', 'media', 'dificil'])
      expect(await porDificuldade(d)).toEqual([...mostrada].filter(([, m]) => m === d).map(([e]) => e).sort())
  })

  it('funciona sem login e recusa valor inválido', async () => {
    await semear({ S3: 1, EC2: 1 })
    await definirTotais('S3 0', 5, 5)
    await definirTotais('EC2 0', 5, 5)
    expect(await enunciados('&dificuldade=facil&topico=S3')).toEqual(['S3 0'])
    for (const filtro of ['&dificuldade=impossivel', '&dificuldade=facil&dificuldade=x', '&dificuldade='])
      expect((await buscar(filtro)).status).toBe(400)
  })

  it('só a primeira resposta muda a dificuldade', async () => {
    await semear({ S3: 1 })
    const alunos = await Promise.all([0, 1, 2, 3, 4].map(i => entrar(`a${i}@x.test`)))
    for (const aluno of alunos.slice(0, 2)) await responder(aluno, 'S3 0', 'certa')
    expect(await porDificuldade('media')).toEqual(['S3 0']) // poucos alunos
    for (const aluno of alunos.slice(2)) await responder(aluno, 'S3 0', 'certa')
    for (const aluno of alunos) await responder(aluno, 'S3 0', 'errada')
    await fazerProva(alunos[0]!, { 'S3 0': 'errada' })
    expect(await totais('S3 0')).toEqual({ responderam: 5, acertaram: 5 })
    expect(await porDificuldade('facil')).toEqual(['S3 0'])
    expect(await erradas(alunos[0]!)).toEqual(['S3 0'])
  })
})

describe('filtros combinados', () => {
  it('exigem todas as condições', async () => {
    await semear({ S3: 4, EC2: 2, IAM: 1 })
    const ana = await entrar('ana@x.test')
    for (const e of ['S3 0', 'S3 1', 'EC2 0', 'IAM 0']) await responder(ana, e, 'errada')
    await responder(ana, 'S3 2', 'certa')
    // Depois das respostas, para os totais não mudarem mais
    for (const e of ['S3 0', 'S3 2', 'S3 3', 'EC2 0', 'IAM 0']) await definirTotais(e, 1, 10)
    for (const e of ['S3 1', 'EC2 1']) await definirTotais(e, 9, 10)
    for (const e of ['S3 1', 'S3 3', 'EC2 0']) await favoritar('ana@x.test', e)

    expect(await enunciados('&apenas=erradas&topico=S3&dificuldade=dificil', ana)).toEqual(['S3 0'])
    expect(await enunciados('&apenas=erradas&topico=S3&topico=EC2&dificuldade=dificil', ana)).toEqual(['EC2 0', 'S3 0'])
    expect(await enunciados('&apenas=erradas&topico=S3&dificuldade=facil&dificuldade=dificil', ana)).toEqual(['S3 0', 'S3 1'])
    expect(await enunciados('&apenas=ineditas&dificuldade=dificil', ana)).toEqual(['S3 3'])
    expect(await enunciados('&apenas=ineditas&topico=EC2', ana)).toEqual(['EC2 1'])
    expect(await enunciados('&apenas=favoritas&topico=S3', ana)).toEqual(['S3 1', 'S3 3'])
    expect(await enunciados('&apenas=favoritas&topico=S3&dificuldade=facil', ana)).toEqual(['S3 1'])
    expect(await enunciados('&apenas=erradas&dificuldade=media', ana)).toEqual([])
  })
})

describe('edição e exclusão', () => {
  it('a versão editada continua favorita, mas volta a ser inédita', async () => {
    await semear({ S3: 1 })
    const admin = await entrar('admin@escola.test')
    const ana = await entrar('ana@x.test')
    await responder(ana, 'S3 0', 'errada')
    await favoritar('ana@x.test', 'S3 0')
    const editada = {
      topico: 'Tecnologia e serviços em nuvem', enunciado: 'Editada', explicacao: '',
      alternativas: [{ texto: 'certa', correta: true }, { texto: 'errada', correta: false }],
    }
    const { status, corpo } = await chamar('PUT', `/admin/questoes/${await idDe('S3 0')}`, editada, admin)
    expect(status).toBe(200)
    expect((await buscar('&apenas=favoritas', ana)).corpo.questoes.map((q: any) => q.id)).toEqual([corpo.id])
    expect(await erradas(ana)).toEqual([])
    expect(await ineditas(ana)).toEqual(['Editada'])
  })

  it('uma questão excluída some de todos os filtros', async () => {
    await semear({ S3: 3 })
    const admin = await entrar('admin@escola.test')
    const ana = await entrar('ana@x.test')
    await responder(ana, 'S3 0', 'errada')
    await favoritar('ana@x.test', 'S3 1')
    await definirTotais('S3 2', 5, 5)
    for (const i of [0, 1, 2]) await chamar('DELETE', `/admin/questoes/${await idDe(`S3 ${i}`)}`, undefined, admin)
    for (const filtro of ['&apenas=erradas', '&apenas=favoritas', '&apenas=ineditas', '&dificuldade=facil'])
      expect(await enunciados(filtro, ana)).toEqual([])
  })

  it('excluir a conta apaga as respostas e as favoritas só dela', async () => {
    await semear({ S3: 1 })
    const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
    for (const [cookie, email] of [[ana, 'ana@x.test'], [bia, 'bia@x.test']] as const) {
      await responder(cookie, 'S3 0', 'errada')
      await favoritar(email, 'S3 0')
    }
    expect((await chamar('DELETE', '/eu', undefined, ana)).status).toBe(204)
    for (const tabela of ['primeiras_respostas', 'favoritas'])
      expect(await env.DB.prepare(`SELECT COUNT(*) n FROM ${tabela}`).first('n')).toBe(1)
    expect(await erradas(bia)).toEqual(['S3 0'])
    expect(await enunciados('&apenas=favoritas', bia)).toEqual(['S3 0'])

    const deVolta = await entrar('ana@x.test')
    expect(await ineditas(deVolta)).toEqual(['S3 0'])
    expect(await enunciados('&apenas=favoritas', deVolta)).toEqual([])
  })
})
