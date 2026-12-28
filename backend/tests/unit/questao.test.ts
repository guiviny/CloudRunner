import { describe, expect, it } from 'vitest'
import { Desempenho } from '../../src/modules/questoes/domain/dificuldade'
import { QuestaoDeMultiplaEscolha } from '../../src/modules/questoes/domain/multipla-escolha'

const responder = (corretas: string[], marcadas: string[]) =>
  new QuestaoDeMultiplaEscolha({
    id: 1, topico: 't', enunciado: 'e', alternativas: [], corretas, explicacao: '', desempenho: new Desempenho(0, 0),
  }).acertou(marcadas)

describe('questão', () => {
  it('múltipla resposta exige todas as corretas e nenhuma incorreta', () => {
    expect(responder(['a', 'c'], ['c', 'a'])).toBe(true)
    expect(responder(['a', 'c'], ['a'])).toBe(false)
    expect(responder(['a', 'c'], ['a', 'b', 'c'])).toBe(false)
    expect(responder(['a', 'c'], ['a', 'a'])).toBe(false)
    expect(responder(['a'], [])).toBe(false)
  })

  it('mantém o gabarito certo depois de sortear as letras', () => {
    const letras = new Set<string>()
    for (let i = 0; i < 100; i++) {
      const n = QuestaoDeMultiplaEscolha.criar({
        topico: ' Conceitos  de nuvem ', enunciado: 'e',
        alternativas: [{ texto: 'sim', correta: true }, { texto: 'não', correta: false }, { texto: 'talvez', correta: false }],
      })
      expect(n.topico).toBe('Conceitos de nuvem')
      expect(n.alternativas.find(a => a.id === n.corretas[0])!.texto).toBe('sim')
      letras.add(n.corretas[0]!)
    }
    expect(letras.size).toBe(3)
  })

  it('lista todos os problemas da questão', () => {
    const invalida = () => QuestaoDeMultiplaEscolha.criar({ topico: '', enunciado: '', alternativas: [{ texto: 'x', correta: false }] })
    expect(invalida).toThrow('Questão inválida')
    try { invalida() } catch (e: any) { expect(e.detalhes).toHaveLength(4) }
  })
})
