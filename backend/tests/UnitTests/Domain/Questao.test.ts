import { describe, expect, it } from 'vitest'
import { type Questao, criarQuestao } from '#Domain/Entities/Questao'
import { acertou } from '#Domain/Services/CorrecaoDeProva'

const q = (id: number, corretas: string[], topico = 't'): Questao => ({
  id, topico, corretas, enunciado: 'e', explicacao: 'x', alternativas: [],
})

describe('questão', () => {
  it('múltipla resposta exige todas as corretas e nenhuma incorreta', () => {
    expect(acertou(q(1, ['a', 'c']), ['c', 'a'])).toBe(true)
    expect(acertou(q(1, ['a', 'c']), ['a'])).toBe(false)
    expect(acertou(q(1, ['a', 'c']), ['a', 'b', 'c'])).toBe(false)
    expect(acertou(q(1, ['a', 'c']), ['a', 'a'])).toBe(false)
    expect(acertou(q(1, ['a']), [])).toBe(false)
  })

  it('mantém o gabarito certo depois de sortear as letras', () => {
    const letras = new Set<string>()
    for (let i = 0; i < 100; i++) {
      const n = criarQuestao({
        topico: ' S3 ', enunciado: 'e',
        alternativas: [{ texto: 'sim', correta: true }, { texto: 'não', correta: false }, { texto: 'talvez', correta: false }],
      })
      expect(n.topico).toBe('S3')
      expect(n.alternativas.find(a => a.id === n.corretas[0])!.texto).toBe('sim')
      letras.add(n.corretas[0]!)
    }
    expect(letras.size).toBe(3)
  })

  it('lista todos os problemas da questão', () => {
    const invalida = () => criarQuestao({ topico: '', enunciado: '', alternativas: [{ texto: 'x', correta: false }] })
    expect(invalida).toThrow('Questão inválida')
    try { invalida() } catch (e: any) { expect(e.detalhes).toHaveLength(4) }
  })
})
