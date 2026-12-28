import { describe, expect, it } from 'vitest'
import { chamar, entrar, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('prova', () => {
  it('não envia gabarito no início, corrige no fim e só aceita um envio', async () => {
    await semear({ S3: 12 })
    const ana = await entrar('ana@x.test')
    const inicio = await chamar('POST', '/provas', { quantidade: 10 }, ana)
    expect(inicio.status).toBe(201)
    expect(inicio.texto).not.toContain('corretas"')
    expect(inicio.texto).not.toContain('explicacao')

    const corpo = { respostas: respostas(inicio.corpo.questoes, 7) }
    const envios = await Promise.all([1, 2].map(() => chamar('POST', `/provas/${inicio.corpo.id}/finalizar`, corpo, ana)))
    expect(envios.map(e => e.status).sort()).toEqual([200, 409])
    const ok = envios.find(e => e.status === 200)!.corpo
    expect(ok).toMatchObject({ acertos: 7, total: 10, pontos: 105, valeRanking: true })
    expect(ok.questoes[0].explicacao).toBe('porque sim')
  })

  it('iniciada sem login, devolve só a nota, mesmo se entregue com login', async () => {
    await semear({ S3: 10 })
    for (const cookie of [undefined, await entrar('ana@x.test')]) {
      const prova = (await chamar('POST', '/provas', { quantidade: 10 })).corpo
      const r = await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes, 7) }, cookie)
      expect(r.corpo).toEqual({
        acertos: 7, total: 10, percentual: 70, pontos: 105, valeRanking: false,
        topicos: [{ topico: 'S3', acertos: 7, total: 10 }], questoes: [],
      })
    }
  })

  it('corrige pela versão que o aluno viu, mesmo se o admin editar ou excluir no meio', async () => {
    const [id1, id2] = await semear({ S3: 2 })
    const admin = await entrar('admin@escola.test')
    const prova = (await chamar('POST', '/provas', { quantidade: 2 })).corpo
    const nova = { topico: 'Tecnologia e serviços em nuvem', enunciado: 'nova', alternativas: [{ texto: 'x', correta: true }, { texto: 'y', correta: false }] }
    expect((await chamar('PUT', `/admin/questoes/${id1}`, nova, admin)).status).toBe(200)
    expect((await chamar('DELETE', `/admin/questoes/${id2}`, undefined, admin)).status).toBe(204)
    const r = await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes) })
    expect(r.corpo.acertos).toBe(2)
  })

  it('não deixa finalizar a prova de outra pessoa', async () => {
    await semear({ S3: 10 })
    const ana = await entrar('ana@x.test')
    const bia = await entrar('bia@x.test')
    const prova = (await chamar('POST', '/provas', { quantidade: 10 }, ana)).corpo
    for (const cookie of [bia, undefined])
      expect((await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [] }, cookie)).status).toBe(404)
    expect((await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [] }, ana)).status).toBe(200)
  })

  describe('questões já respondidas', () => {
    const ids = (questoes: any[]): number[] => questoes.map(q => q.id)
    const iniciar = async (quantidade: number, cookie?: string) =>
      (await chamar('POST', '/provas', { quantidade }, cookie)).corpo.questoes as any[]
    /** Faz uma prova e devolve os ids respondidos. */
    async function responder(quantidade: number, acertos: number, cookie: string) {
      const prova = (await chamar('POST', '/provas', { quantidade }, cookie)).corpo
      await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes, acertos) }, cookie)
      return ids(prova.questoes.slice(0, acertos))
    }

    it('só entram para completar a quantidade', async () => {
      const todas = await semear({ S3: 20 })
      const ana = await entrar('ana@x.test')
      const respondidas = await responder(12, 12, ana)
      const ineditas = todas.filter(id => !respondidas.includes(id))

      expect(ids(await iniciar(8, ana)).sort()).toEqual(ineditas.sort())
      const maior = ids(await iniciar(11, ana))
      expect(new Set(maior).size).toBe(11)
      expect(maior).toEqual(expect.arrayContaining(ineditas))
    })

    it('em branco continua inédita, e a resposta de um aluno não afeta os outros', async () => {
      const todas = await semear({ S3: 30 })
      const ana = await entrar('ana@x.test')
      const respondidas = await responder(30, 15, ana)
      expect(ids(await iniciar(15, ana)).sort()).toEqual(todas.filter(id => !respondidas.includes(id)).sort())
      // Só as inéditas da Ana sairiam por acaso em 1 de 155 milhões de sorteios
      for (const cookie of [await entrar('bia@x.test'), undefined])
        expect(ids(await iniciar(15, cookie)).some(id => respondidas.includes(id))).toBe(true)
    })

    it('mantêm a distribuição entre os tópicos, nas inéditas e nas que completam', async () => {
      await semear({ EC2: 10, S3: 10 })
      const ana = await entrar('ana@x.test')
      await responder(12, 12, ana) // 6 de cada
      const conta = (questoes: any[]) => questoes.filter(q => q.topico === 'S3').length
      expect(conta(await iniciar(4, ana))).toBe(2)
      expect(conta(await iniciar(12, ana))).toBe(6)
    })
  })

  describe('pesos da prova real', () => {
    const [CONCEITOS, SEGURANCA, TECNOLOGIA, FATURAMENTO] = [
      'Conceitos de nuvem', 'Segurança e conformidade', 'Tecnologia e serviços em nuvem', 'Faturamento, preços e suporte',
    ] as const
    const semearProva = (quantas = 25) =>
      semear(Object.fromEntries([CONCEITOS, SEGURANCA, TECNOLOGIA, FATURAMENTO].map(t => [t, quantas])))
    const sortear = async (quantidade: number, cookie?: string, topicos?: string[]) =>
      (await chamar('POST', '/provas', { quantidade, topicos }, cookie)).corpo.questoes as any[]
    const conta = (questoes: any[], topico: string) => questoes.filter(q => q.topico === topico).length
    const porTopico = (questoes: any[]) => [CONCEITOS, SEGURANCA, TECNOLOGIA, FATURAMENTO].map(t => conta(questoes, t))

    it('valem com todos os tópicos, em qualquer tamanho', async () => {
      await semearProva()
      expect(porTopico(await sortear(10))).toEqual([2, 3, 4, 1])
      expect(porTopico(await sortear(20))).toEqual([5, 6, 7, 2])
      const completa = await sortear(65)
      expect(porTopico(completa)).toEqual([16, 19, 22, 8])
      expect(new Set(completa.map(q => q.id)).size).toBe(65)
    })

    it('se faltarem questões em um tópico, os outros completam', async () => {
      await semear({ [CONCEITOS]: 2, [SEGURANCA]: 30, [FATURAMENTO]: 30, [TECNOLOGIA]: 30 })
      const questoes = await sortear(40)
      expect(questoes).toHaveLength(40)
      expect(porTopico(questoes)).toEqual([2, 15, 17, 6])
    })

    it('valem mais que as inéditas, que vêm primeiro dentro de cada tópico', async () => {
      await semearProva(6)
      const ana = await entrar('ana@x.test')
      // Responde às 6 de faturamento e a 3 das 6 de segurança
      const vistas: number[] = []
      for (const [topico, quantas] of [[FATURAMENTO, 6], [SEGURANCA, 3]] as const) {
        const prova = (await chamar('POST', '/provas', { quantidade: quantas, topicos: [topico] }, ana)).corpo
        await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes) }, ana)
        vistas.push(...prova.questoes.map((q: any) => q.id))
      }
      const questoes = await sortear(10, ana)
      expect(porTopico(questoes)).toEqual([2, 3, 4, 1])
      expect(questoes.filter(q => vistas.includes(q.id)).map(q => q.topico)).toEqual([FATURAMENTO])
    })

    it('não valem para tópicos escolhidos nem para o estudo', async () => {
      await semearProva()
      const escolhidas = await sortear(10, undefined, [SEGURANCA, FATURAMENTO])
      expect([conta(escolhidas, SEGURANCA), conta(escolhidas, FATURAMENTO)]).toEqual([5, 5])
      const { questoes } = (await chamar('GET', '/estudo/questoes?quantidade=12')).corpo
      expect(porTopico(questoes)).toEqual([3, 3, 3, 3])
    })
  })

  it('avisa quando não há questões', async () => {
    expect((await chamar('POST', '/provas', { quantidade: 5 })).status).toBe(404)
  })
})
