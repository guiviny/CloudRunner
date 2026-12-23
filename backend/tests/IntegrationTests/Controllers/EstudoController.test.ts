import { describe, expect, it } from 'vitest'
import { chamar, respostas, semear, usarBancoLimpo } from '../Common/Ajuda'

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
    expect((await chamar('GET', '/topicos')).corpo.topicos).toContainEqual({ topico: 'EC2', questoes: 3 })
  })

  it('corrige na hora e explica', async () => {
    await semear({ S3: 1 })
    const [q] = (await chamar('GET', '/estudo/questoes?quantidade=1')).corpo.questoes
    const [certa] = respostas([q])
    expect((await chamar('POST', '/estudo/respostas', certa)).corpo).toEqual({
      acertou: true, corretas: certa!.alternativas, explicacao: 'porque sim',
    })
    expect((await chamar('POST', '/estudo/respostas', { questaoId: q.id, alternativas: [] })).corpo.acertou).toBe(false)
    expect((await chamar('POST', '/estudo/respostas', { questaoId: 999, alternativas: [] })).status).toBe(404)
  })

  it('recusa quantidade inválida', async () => {
    for (const n of ['0', '66', '1.5', 'x', '']) expect((await chamar('GET', `/estudo/questoes?quantidade=${n}`)).status).toBe(400)
  })
})
