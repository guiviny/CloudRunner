import { describe, expect, it } from 'vitest'
import { chamar, entrar, env, fazerProva, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

const NIVEIS = [['iniciante', 3], ['intermediario', 6], ['avancado', 8], ['especialista', 9]] as const

describe('nível do aluno', () => {
  const nivel = async (cookie: string) => (await chamar('GET', '/eu', undefined, cookie)).corpo.nivel
  /** Grava uma prova já entregue, com 10 questões. */
  const gravar = (email: string, acertos: number, { entregue = Date.now(), vale = 1 } = {}) =>
    env.DB.prepare(
      `INSERT INTO provas (id, usuario_id, questoes, total, iniciada_em, expira_em, finalizada_em, acertos, pontos, vale_ranking)
       SELECT ?, id, '[]', 10, 0, 0, ?, ?, 0, ? FROM usuarios WHERE email = ?`,
    ).bind(crypto.randomUUID(), entregue, acertos, vale, email).run()
  /** Divide as questões de cada tópico em partes iguais: fáceis, médias e difíceis. */
  const classificar = () =>
    env.DB.prepare(
      `UPDATE questoes SET responderam = 10, acertaram = CASE id % 3 WHEN 0 THEN 9 WHEN 1 THEN 5 ELSE 1 END`,
    ).run()
  const iniciar = async (quantidade: number, cookie?: string, topicos?: string[]) =>
    (await chamar('POST', '/provas', { quantidade, topicos }, cookie)).corpo
  const contar = (questoes: any[]) => ['facil', 'media', 'dificil'].map(d => questoes.filter(q => q.dificuldade === d).length)

  it('quem acerta mais recebe mais difíceis', async () => {
    await semear({ S3: 60 })
    await classificar()
    const recebidas: Record<string, number[]> = {}
    for (const [esperado, acertos] of NIVEIS) {
      const cookie = await entrar(`${esperado}@x.test`)
      await gravar(`${esperado}@x.test`, acertos)
      expect(await nivel(cookie)).toBe(esperado)
      recebidas[esperado] = contar((await iniciar(20, cookie, ['S3'])).questoes)
    }
    expect(recebidas).toEqual({ iniciante: [10, 8, 2], intermediario: [6, 9, 5], avancado: [3, 9, 8], especialista: [1, 7, 12] })
  })

  it('mantém os pesos da prova real em todos os níveis', async () => {
    const TOPICOS = ['Conceitos de nuvem', 'Segurança e conformidade', 'Tecnologia e serviços em nuvem', 'Faturamento, preços e suporte']
    await semear(Object.fromEntries(TOPICOS.map(t => [t, 60])))
    await classificar()
    for (const [email, acertos] of NIVEIS) {
      const cookie = await entrar(`${email}@x.test`)
      await gravar(`${email}@x.test`, acertos)
      const { questoes } = await iniciar(65, cookie)
      expect(TOPICOS.map(t => questoes.filter((q: any) => q.topico === t).length)).toEqual([16, 19, 22, 8])
    }
  })

  it('com tópicos escolhidos, divide igualmente mesmo que um só tenha fáceis e o outro só difíceis', async () => {
    await semear({ Facil: 40, Dificil: 40, Pequeno: 3 })
    await env.DB.prepare("UPDATE questoes SET responderam = 10, acertaram = CASE topico WHEN 'Facil' THEN 9 ELSE 1 END").run()
    for (const [email, acertos] of [NIVEIS[0], NIVEIS[3]]) {
      const cookie = await entrar(`${email}@x.test`)
      await gravar(`${email}@x.test`, acertos)
      const porTopico = async (topicos: string[]) => {
        const { questoes } = await iniciar(20, cookie, topicos)
        return topicos.map(t => questoes.filter((q: any) => q.topico === t).length)
      }
      expect(await porTopico(['Facil', 'Dificil'])).toEqual([10, 10])
      const [facil, dificil, pequeno] = await porTopico(['Facil', 'Dificil', 'Pequeno']) as [number, number, number]
      expect(pequeno).toBe(3)
      expect([facil, dificil].sort()).toEqual([8, 9]) // os outros completam
    }
  })

  it('se faltarem difíceis, as outras completam', async () => {
    await semear({ S3: 20 })
    const ana = await entrar('ana@x.test')
    await gravar('ana@x.test', 10)
    expect(contar((await iniciar(20, ana)).questoes)).toEqual([0, 20, 0]) // todas ainda médias
    await env.DB.prepare('UPDATE questoes SET responderam = 10, acertaram = 0 WHERE id IN (SELECT id FROM questoes LIMIT 3)').run()
    expect(contar((await iniciar(10, ana)).questoes)).toEqual([0, 7, 3])
  })

  it('as inéditas continuam primeiro', async () => {
    await semear({ S3: 30 })
    await classificar()
    const ana = await entrar('ana@x.test')
    await gravar('ana@x.test', 10)
    // Responde a todas as 10 difíceis
    await env.DB.prepare(
      `INSERT INTO primeiras_respostas (questao_id, usuario_id, acertou)
       SELECT q.id, u.id, 1 FROM questoes q, usuarios u WHERE q.acertaram = 1 AND u.email = 'ana@x.test'`,
    ).run()
    await classificar() // o gatilho somou as respostas
    expect(contar((await iniciar(20, ana)).questoes)).toEqual([10, 10, 0])
  })

  it('usa só as 5 últimas provas que valeram, e desce quando o aluno piora', async () => {
    const ana = await entrar('ana@x.test')
    expect(await nivel(ana)).toBeNull()
    await gravar('ana@x.test', 0, { vale: 0 }) // curta, atrasada ou com gabarito visto
    expect(await nivel(ana)).toBeNull()
    for (const i of [1, 2, 3, 4, 5]) await gravar('ana@x.test', 10, { entregue: i })
    expect(await nivel(ana)).toBe('especialista')
    await gravar('ana@x.test', 0, { entregue: 6 }) // 40 de 50
    expect(await nivel(ana)).toBe('avancado')
    for (const i of [7, 8, 9]) await gravar('ana@x.test', 0, { entregue: i })
    expect(await nivel(ana)).toBe('iniciante')
    expect(await nivel(await entrar('bia@x.test'))).toBeNull()
  })

  it('vem das provas entregues de verdade', async () => {
    await semear({ S3: 20 })
    const ana = await entrar('ana@x.test')
    await fazerProva(undefined, 10, 0)
    await fazerProva(ana, 9, 0)
    expect(await nivel(ana)).toBeNull()
    await fazerProva(ana, 10, 9)
    expect(await nivel(ana)).toBe('especialista')
  })

  it('as difíceis valem mais pontos', async () => {
    await semear({ S3: 3 })
    await classificar()
    const ana = await entrar('ana@x.test')
    const prova = await iniciar(3, ana)
    const r = await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: respostas(prova.questoes) }, ana)
    expect(r.corpo).toMatchObject({ acertos: 3, pontos: 45 })
  })
})
