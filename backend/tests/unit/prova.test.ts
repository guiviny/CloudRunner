import { describe, expect, it } from 'vitest'
import { Prova } from '../../src/modules/provas/domain/prova'
import { Desempenho } from '../../src/modules/questoes/domain/dificuldade'
import { QuestaoDeMultiplaEscolha } from '../../src/modules/questoes/domain/multipla-escolha'

const q = (id: number, corretas: string[], topico = 't') =>
  new QuestaoDeMultiplaEscolha({ id, topico, enunciado: 'e', alternativas: [], corretas, explicacao: 'x', desempenho: new Desempenho(0, 0) })

describe('prova', () => {
  const dez = Array.from({ length: 10 }, (_, i) => i + 1)
  const gabarito = dez.map(i => q(i, ['a'], i <= 5 ? 'x' : 'y'))

  it('conta em branco como erro e ignora questão de fora', () => {
    const r = Prova.iniciar('u', dez, 0).corrigir(gabarito, [
      { questaoId: 1, alternativas: ['a'] },
      { questaoId: 6, alternativas: ['b'] },
      { questaoId: 999, alternativas: ['a'] },
    ], 1)
    expect(r).toMatchObject({ acertos: 1, total: 10, percentual: 10, pontos: 15, valeRanking: true })
    expect(r.topicos).toEqual([{ topico: 'x', acertos: 1, total: 5 }, { topico: 'y', acertos: 0, total: 5 }])
  })

  it('cada acerto vale conforme a dificuldade da questão', () => {
    const comAcerto = (id: number, acertaram: number) =>
      new QuestaoDeMultiplaEscolha({
        id, topico: 't', enunciado: 'e', alternativas: [], corretas: ['a'], explicacao: '', desempenho: new Desempenho(100, acertaram),
      })
    const questoes = [comAcerto(1, 90), comAcerto(2, 50), comAcerto(3, 10), comAcerto(4, 10)]
    const pontos = (...certas: number[]) =>
      Prova.iniciar('u', [1, 2, 3, 4], 0).corrigir(questoes, certas.map(questaoId => ({ questaoId, alternativas: ['a'] })), 1).pontos
    expect([pontos(), pontos(1), pontos(2), pontos(3), pontos(1, 2, 3, 4)]).toEqual([0, 10, 15, 20, 65])
  })

  it('deixa cada tipo de questão decidir se a resposta está certa', () => {
    class AceitaQualquerResposta extends QuestaoDeMultiplaEscolha {
      override acertou(marcadas: readonly string[]) {
        return marcadas.length > 0
      }
    }
    const outroTipo = new AceitaQualquerResposta({
      id: 2, topico: 't', enunciado: 'e', alternativas: [], corretas: ['a'], explicacao: 'x', desempenho: new Desempenho(0, 0),
    })
    const respostas = [1, 2].map(questaoId => ({ questaoId, alternativas: ['b'] }))
    const r = Prova.iniciar('u', [1, 2], 0).corrigir([q(1, ['a']), outroTipo], respostas, 1)
    expect(r.questoes.map(x => x.acertou)).toEqual([false, true])
  })

  it('só vale ranking com login, tamanho mínimo e dentro do tempo', () => {
    const vale = (usuario: string | null, ids: number[], atraso: number) => {
      const p = Prova.iniciar(usuario, ids, 0)
      return p.corrigir(gabarito, [], p.expiraEm + atraso).valeRanking
    }
    expect(vale('u', dez, 30_000)).toBe(true)
    expect(vale('u', dez, 30_001)).toBe(false)
    expect(vale(null, dez, 0)).toBe(false)
    expect(vale('u', dez.slice(1), 0)).toBe(false)
  })

  it('65 questões dão 90 minutos', () => {
    expect(Prova.iniciar(null, Array(65).fill(1), 0).expiraEm).toBe(90 * 60_000)
  })
})
