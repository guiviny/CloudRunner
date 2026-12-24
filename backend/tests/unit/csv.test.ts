import { describe, expect, it } from 'vitest'
import { lerCsv, questoesDoCsv } from '../../src/modules/questoes/application/csv'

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
