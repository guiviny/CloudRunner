import { describe, expect, it } from 'vitest'
import { Questao } from '#Domain/Entities/Questao'

const q = (corretas: string[]) => new Questao(1, 't', 'e', [], corretas, 'x')

describe('questão', () => {
  it('múltipla resposta exige todas as corretas e nenhuma incorreta', () => {
    expect(q(['a', 'c']).acertou(['c', 'a'])).toBe(true)
    expect(q(['a', 'c']).acertou(['a'])).toBe(false)
    expect(q(['a', 'c']).acertou(['a', 'b', 'c'])).toBe(false)
    expect(q(['a', 'c']).acertou(['a', 'a'])).toBe(false)
    expect(q(['a']).acertou([])).toBe(false)
  })

  it('mantém o gabarito certo depois de sortear as letras', () => {
    const letras = new Set<string>()
    for (let i = 0; i < 100; i++) {
      const n = Questao.criar({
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
    const invalida = () => Questao.criar({ topico: '', enunciado: '', alternativas: [{ texto: 'x', correta: false }] })
    expect(invalida).toThrow('Questão inválida')
    try { invalida() } catch (e: any) { expect(e.detalhes).toHaveLength(4) }
  })
})
