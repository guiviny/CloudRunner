import { describe, expect, it, vi } from 'vitest'
import { chamar, entrar, env, fazerProva, semear, usarBancoLimpo } from './ajuda'

usarBancoLimpo()

describe('ranking', () => {
  it('soma só a melhor prova de cada dia e não expõe e-mail', async () => {
    await semear({ S3: 20 })
    const ana = await entrar('ana@x.test')
    const bia = await entrar('bia@x.test')
    await chamar('PATCH', '/eu', { apelido: 'Ana' }, ana)
    await chamar('PATCH', '/eu', { apelido: 'Bia' }, bia)

    const relogio = vi.spyOn(Date, 'now').mockReturnValue(Date.now() - 86_400_000) // ontem
    try {
      await fazerProva(ana, 10, 6)
    } finally {
      relogio.mockRestore()
    }
    await fazerProva(ana, 10, 5)
    await fazerProva(ana, 10, 3) // pior que a de hoje: não soma
    await fazerProva(ana, 9, 9) // curta: não vale
    await fazerProva(bia, 10, 9)
    await fazerProva(undefined, 10, 10) // sem login: não vale

    const r = await chamar('GET', '/ranking')
    expect(r.corpo.ranking).toEqual([
      { posicao: 1, apelido: 'Ana', pontos: 165 },
      { posicao: 2, apelido: 'Bia', pontos: 135 },
    ])
    expect(r.texto).not.toContain('@')
    expect((await chamar('GET', '/eu/provas', undefined, ana)).corpo.provas).toHaveLength(4)
  })
})
