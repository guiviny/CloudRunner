import { describe, expect, it } from 'vitest'
import { lerCsv, questoesDoCsv } from '../src/application/csv'
import { corrigirProva, iniciarProva } from '../src/domain/prova'
import { acertou, criarQuestao, type Questao } from '../src/domain/questao'
import { validarApelido } from '../src/domain/usuario'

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

describe('prova', () => {
  const dez = Array.from({ length: 10 }, (_, i) => i + 1)
  const gabarito = dez.map(i => q(i, ['a'], i <= 5 ? 'x' : 'y'))

  it('conta em branco como erro e ignora questão de fora', () => {
    const r = corrigirProva(iniciarProva('u', dez, 0), gabarito, [
      { questaoId: 1, alternativas: ['a'] },
      { questaoId: 6, alternativas: ['b'] },
      { questaoId: 999, alternativas: ['a'] },
    ], 1)
    expect(r).toMatchObject({ acertos: 1, total: 10, percentual: 10, pontos: 10, valeRanking: true })
    expect(r.topicos).toEqual([{ topico: 'x', acertos: 1, total: 5 }, { topico: 'y', acertos: 0, total: 5 }])
  })

  it('só vale ranking com login, tamanho mínimo e dentro do tempo', () => {
    const vale = (usuario: string | null, ids: number[], atraso: number) => {
      const p = iniciarProva(usuario, ids, 0)
      return corrigirProva(p, gabarito, [], p.expiraEm + atraso).valeRanking
    }
    expect(vale('u', dez, 30_000)).toBe(true)
    expect(vale('u', dez, 30_001)).toBe(false)
    expect(vale(null, dez, 0)).toBe(false)
    expect(vale('u', dez.slice(1), 0)).toBe(false)
  })

  it('65 questões dão 90 minutos', () => {
    expect(iniciarProva(null, Array(65).fill(1), 0).expiraEm).toBe(90 * 60_000)
  })
})

describe('csv', () => {
  it('lê aspas, separadores e quebras de linha dentro do campo', () => {
    expect(lerCsv('\uFEFFa;b\r\n"x; ""y""";"l1\nl2"\r\n\r\n')).toEqual([['a', 'b'], ['x; "y"', 'l1\nl2']])
    expect(lerCsv('a,b\n1,\n')).toEqual([['a', 'b'], ['1', '']])
    expect(() => lerCsv('a\n"x')).toThrow('aspas')
  })

  it('converte linhas em questões e aponta letra inexistente', () => {
    const cab = 'topico,enunciado,alternativa_a,alternativa_b,alternativa_c,corretas\n'
    expect(questoesDoCsv(cab + 'S3,e,um,dois,três,"A, c"')[0]!.alternativas.map(a => a.correta)).toEqual([true, false, true])
    expect(() => questoesDoCsv(cab + 'S3,e,um,dois,,c')).toThrow('CSV inválido')
    expect(() => questoesDoCsv('topico\nS3')).toThrow('Faltam colunas')
  })
})

it('valida apelido', () => {
  expect(validarApelido('  João   da Silva ')).toBe('João da Silva')
  for (const ruim of ['ab', 'x'.repeat(21), '<b>oi</b>', '']) expect(() => validarApelido(ruim)).toThrow()
})
