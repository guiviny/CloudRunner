import { describe, expect, it } from 'vitest'
import { chamar, entrar, respostas, semear, usarBancoLimpo } from '../Common/Ajuda'

usarBancoLimpo()

describe('prova', () => {
  it('não envia gabarito no início, corrige no fim e só aceita um envio', async () => {
    await semear({ S3: 12 })
    const inicio = await chamar('POST', '/provas', { quantidade: 10 })
    expect(inicio.status).toBe(201)
    expect(inicio.texto).not.toContain('corretas"')
    expect(inicio.texto).not.toContain('explicacao')

    const corpo = { respostas: respostas(inicio.corpo.questoes, 7) }
    const envios = await Promise.all([1, 2].map(() => chamar('POST', `/provas/${inicio.corpo.id}/finalizar`, corpo)))
    expect(envios.map(e => e.status).sort()).toEqual([200, 409])
    const ok = envios.find(e => e.status === 200)!.corpo
    expect(ok).toMatchObject({ acertos: 7, total: 10, pontos: 70, valeRanking: false })
    expect(ok.questoes[0].explicacao).toBe('porque sim')
  })

  it('corrige pela versão que o aluno viu, mesmo se o admin editar ou excluir no meio', async () => {
    const [id1, id2] = await semear({ S3: 2 })
    const admin = await entrar('admin@escola.test')
    const prova = (await chamar('POST', '/provas', { quantidade: 2 })).corpo
    const nova = { topico: 'S3', enunciado: 'nova', alternativas: [{ texto: 'x', correta: true }, { texto: 'y', correta: false }] }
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

  it('avisa quando não há questões', async () => {
    expect((await chamar('POST', '/provas', { quantidade: 5 })).status).toBe(404)
  })
})
