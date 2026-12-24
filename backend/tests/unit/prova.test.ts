import { describe, expect, it } from 'vitest'
import { corrigirProva, novaProva } from '../../src/modules/provas/domain/prova'

const q = (id: number, corretas: string[], topico = 't') => ({ id, topico, enunciado: 'e', alternativas: [], corretas, explicacao: 'x', percentualDeAcerto: null, dificuldade: null })

describe('prova', () => {
  const dez = Array.from({ length: 10 }, (_, i) => i + 1)
  const gabarito = dez.map(i => q(i, ['a'], i <= 5 ? 'x' : 'y'))

  it('conta em branco como erro e ignora questão de fora', () => {
    const r = corrigirProva(novaProva('u', dez, 0), gabarito, [
      { questaoId: 1, alternativas: ['a'] },
      { questaoId: 6, alternativas: ['b'] },
      { questaoId: 999, alternativas: ['a'] },
    ], 1)
    expect(r).toMatchObject({ acertos: 1, total: 10, percentual: 10, pontos: 10, valeRanking: true })
    expect(r.topicos).toEqual([{ topico: 'x', acertos: 1, total: 5 }, { topico: 'y', acertos: 0, total: 5 }])
  })

  it('só vale ranking com login, tamanho mínimo e dentro do tempo', () => {
    const vale = (usuario: string | null, ids: number[], atraso: number) => {
      const p = novaProva(usuario, ids, 0)
      return corrigirProva(p, gabarito, [], p.expiraEm + atraso).valeRanking
    }
    expect(vale('u', dez, 30_000)).toBe(true)
    expect(vale('u', dez, 30_001)).toBe(false)
    expect(vale(null, dez, 0)).toBe(false)
    expect(vale('u', dez.slice(1), 0)).toBe(false)
  })

  it('65 questões dão 90 minutos', () => {
    expect(novaProva(null, Array(65).fill(1), 0).expiraEm).toBe(90 * 60_000)
  })
})
