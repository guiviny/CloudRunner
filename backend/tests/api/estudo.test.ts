import { describe, expect, it } from 'vitest'
import { chamar, entrar, env, fazerProva, respostas, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('estudo', () => {
  it('distribui o sorteio entre os tópicos, sem repetir e sem gabarito', async () => {
    await semear({ EC2: 30, S3: 30, IAM: 2 })
    const r = await chamar('GET', '/estudo/questoes?quantidade=12')
    const conta: Record<string, number> = {}
    for (const q of r.corpo.questoes) conta[q.topico] = (conta[q.topico] ?? 0) + 1
    expect(conta).toEqual({ EC2: 5, S3: 5, IAM: 2 })
    expect(new Set(r.corpo.questoes.map((q: any) => q.id)).size).toBe(12)
    expect(r.texto).not.toContain('corretas"')
    expect(r.texto).not.toContain('explicacao')
  })

  it('filtra por um ou mais tópicos', async () => {
    await semear({ EC2: 3, S3: 3, IAM: 3 })
    const topicos = async (f: string) =>
      [...new Set((await chamar('GET', `/estudo/questoes?quantidade=9${f}`)).corpo.questoes.map((q: any) => q.topico))].sort()
    expect(await topicos('&topico=S3')).toEqual(['S3'])
    expect(await topicos('&topico=S3&topico=IAM')).toEqual(['IAM', 'S3'])
  })

  it('corrige na hora e explica', async () => {
    await semear({ S3: 1 })
    const [q] = (await chamar('GET', '/estudo/questoes?quantidade=1')).corpo.questoes
    const [certa] = respostas([q])
    const ana = await entrar('ana@x.test')
    expect((await chamar('POST', '/estudo/respostas', certa, ana)).corpo).toEqual({
      acertou: true, corretas: certa!.alternativas, explicacao: 'porque sim',
    })
    expect((await chamar('POST', '/estudo/respostas', { questaoId: q.id, alternativas: [] }, ana)).corpo.acertou).toBe(false)
    expect((await chamar('POST', '/estudo/respostas', { questaoId: 999, alternativas: [] }, ana)).status).toBe(404)
  })

  it('só corrige com login, sem revelar o gabarito a visitantes', async () => {
    const [id] = await semear({ S3: 1 })
    const r = await chamar('POST', '/estudo/respostas', { questaoId: id, alternativas: [] })
    expect(r.status).toBe(401)
    expect(r.texto).not.toContain('corretas')
  })

  describe('com uma prova em aberto', () => {
    const responder = (questaoId: number, cookie: string) => chamar('POST', '/estudo/respostas', { questaoId, alternativas: [] }, cookie)
    const sortear = (cookie?: string) => chamar('GET', '/estudo/questoes?quantidade=65', undefined, cookie)
    const iniciar = async (cookie: string, quantidade = 10) => (await chamar('POST', '/provas', { quantidade }, cookie)).corpo

    it('não corrige nem sorteia as questões dela, só para aquele aluno, até a entrega', async () => {
      await semear({ S3: 12 })
      const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
      const prova = await iniciar(ana)
      const naProva: number[] = prova.questoes.map((q: any) => q.id)
      for (const id of naProva) {
        const r = await responder(id, ana)
        expect(r.status).toBe(409)
        expect(r.texto).not.toContain('corretas')
      }
      const livres: number[] = (await sortear(ana)).corpo.questoes.map((q: any) => q.id)
      expect(livres).toHaveLength(2)
      expect(livres.filter(id => naProva.includes(id))).toEqual([])
      expect((await responder(livres[0]!, ana)).status).toBe(200)
      expect((await responder(naProva[0]!, bia)).status).toBe(200)
      expect((await sortear(bia)).corpo.questoes).toHaveLength(12)

      await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [] }, ana)
      expect((await responder(naProva[0]!, ana)).status).toBe(200)
      expect((await sortear(ana)).corpo.questoes).toHaveLength(12)
    })

    it('avisa se todas as questões estão na prova, e libera quando ela não vale mais ranking', async () => {
      await semear({ S3: 10 })
      const ana = await entrar('ana@x.test')
      const prova = await iniciar(ana)
      const expirarHa = (ms: number) => env.DB.prepare('UPDATE provas SET expira_em = ?').bind(Date.now() - ms).run()
      expect((await sortear(ana)).status).toBe(409)
      await expirarHa(10_000) // ainda na tolerância do envio
      expect((await responder(prova.questoes[0].id, ana)).status).toBe(409)
      await expirarHa(31_000)
      expect((await responder(prova.questoes[0].id, ana)).status).toBe(200)
      expect((await sortear(ana)).corpo.questoes).toHaveLength(10)
    })

    it('entregar outra prova com as mesmas questões tira a primeira do ranking', async () => {
      await semear({ S3: 10 })
      const [ana, bia] = [await entrar('ana@x.test'), await entrar('bia@x.test')]
      const [espia, valendo] = [await iniciar(ana), await iniciar(ana)]
      await fazerProva(bia, 10, 10) // a prova de outra pessoa não interfere
      expect((await chamar('POST', `/provas/${espia.id}/finalizar`, { respostas: [] }, ana)).corpo.valeRanking).toBe(true)
      const r = await chamar('POST', `/provas/${valendo.id}/finalizar`, { respostas: respostas(valendo.questoes) }, ana)
      expect(r.corpo).toMatchObject({ percentual: 100, valeRanking: false })
      await env.DB.prepare('UPDATE provas SET finalizada_em = finalizada_em - 1000').run()
      expect((await fazerProva(ana, 10, 10)).corpo.valeRanking).toBe(true) // iniciada depois das outras
    })

    describe('e questões editadas depois do início', () => {
      const editar = async (id: number, admin: string): Promise<number> => {
        const alternativas = [{ texto: 'certa', correta: true }, { texto: 'errada', correta: false }]
        const nova = { topico: 'Tecnologia e serviços em nuvem', enunciado: `Editada ${id}`, alternativas }
        return (await chamar('PUT', `/admin/questoes/${id}`, nova, admin)).corpo.id
      }

      it('não corrige nem sorteia nenhuma versão das que estão na prova', async () => {
        const antiga = (await semear({ S3: 11 }))[0]!
        const [ana, admin] = [await entrar('ana@x.test'), await entrar('admin@escola.test')]
        const prova = await iniciar(ana)
        const naProva: number[] = prova.questoes.map((q: any) => q.id)
        const livre = Array.from({ length: 11 }, (_, i) => antiga + i).find(id => !naProva.includes(id))!

        const segunda = await editar(naProva[0]!, admin)
        const terceira = await editar(segunda, admin)
        const livreEditada = await editar(livre, admin)
        for (const id of [naProva[0]!, segunda, terceira]) expect((await responder(id, ana)).status).toBe(409)
        expect((await sortear(ana)).corpo.questoes.map((q: any) => q.id)).toEqual([livreEditada])
        expect((await responder(livreEditada, ana)).status).toBe(200)

        await chamar('POST', `/provas/${prova.id}/finalizar`, { respostas: [] }, ana)
        expect((await responder(terceira, ana)).status).toBe(200)
      })

      it('não corrige a versão antiga se a prova tem a nova', async () => {
        const [primeira] = await semear({ S3: 1 })
        const [ana, admin] = [await entrar('ana@x.test'), await entrar('admin@escola.test')]
        const segunda = await editar(primeira!, admin)
        expect((await iniciar(ana, 1)).questoes[0].id).toBe(segunda)
        expect((await responder(primeira!, ana)).status).toBe(409)
        await editar(segunda, admin)
        expect((await sortear(ana)).status).toBe(409)
      })

      it('entregar outra prova com as novas versões tira a primeira do ranking', async () => {
        const ids = await semear({ S3: 10 })
        const [ana, admin] = [await entrar('ana@x.test'), await entrar('admin@escola.test')]
        const valendo = await iniciar(ana)
        for (const id of ids) await editar(await editar(id, admin), admin)
        expect((await fazerProva(ana, 10, 0)).corpo.valeRanking).toBe(true)
        const r = await chamar('POST', `/provas/${valendo.id}/finalizar`, { respostas: respostas(valendo.questoes) }, ana)
        expect(r.corpo).toMatchObject({ percentual: 100, valeRanking: false })
      })
    })
  })

  it('recusa quantidade inválida', async () => {
    for (const n of ['0', '66', '1.5', 'x', '']) expect((await chamar('GET', `/estudo/questoes?quantidade=${n}`)).status).toBe(400)
  })
})
