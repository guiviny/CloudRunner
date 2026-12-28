import { describe, expect, it } from 'vitest'
import { lerCsv, questoesDoCsv } from '../../src/modules/questoes/application/csv'

describe('csv', () => {
  it('lê aspas, separadores e quebras de linha dentro do campo', () => {
    expect(lerCsv('\uFEFFa;b\r\n"x; ""y""";"l1\nl2"\r\n\r\n')).toEqual([['a', 'b'], ['x; "y"', 'l1\nl2']])
    expect(lerCsv('a,b\n1,\n')).toEqual([['a', 'b'], ['1', '']])
    expect(() => lerCsv('a\n"x')).toThrow('aspas')
  })

  it('trata aspas e quebras fora do comum como texto ou como erro', () => {
    expect(lerCsv('a;b\nx "y" z;"ab"c"d"')).toEqual([['a', 'b'], ['x "y" z', 'abc"d"']]) // aspas no meio do campo
    expect(lerCsv('a;b\r\n"";"l1\r\nl2;"\r\n;\n;x')).toEqual([['a', 'b'], ['', 'l1\r\nl2;'], ['', 'x']])
    expect(lerCsv('')).toEqual([])
    expect(() => lerCsv('a;b\n"x"";y\n')).toThrow('aspas')
  })

  it('recusa campo preenchido fora das colunas, mas não os vazios que o Excel acrescenta', () => {
    const cab = 'topico;enunciado;alternativa_a;alternativa_b;corretas;explicacao'
    expect(questoesDoCsv(`${cab};;\nS3;e;um;dois;a;ok;; ;`)).toHaveLength(1)
    for (const cabecalho of [cab, `${cab};;`])
      try {
        questoesDoCsv(`${cabecalho}\nS3;e;um;dois;a;ok\nS3;e;um;dois;z;parte 1; parte 2`)
        expect.unreachable()
      } catch (e: any) {
        expect(e.detalhes).toEqual([expect.stringMatching(/^questão 2: há mais campos/), 'questão 2: não existe a alternativa z'])
      }
  })

  it('converte linhas em questões e aponta letra inexistente', () => {
    const cab = 'topico,enunciado,alternativa_a,alternativa_b,alternativa_c,corretas\n'
    expect(questoesDoCsv(cab + 'S3,e,um,dois,três,"A, c"')[0]!.alternativas.map(a => a.correta)).toEqual([true, false, true])
    expect(() => questoesDoCsv(cab + 'S3,e,um,dois,,c')).toThrow('CSV inválido')
    expect(() => questoesDoCsv('topico\nS3')).toThrow('Faltam colunas')
  })
})
