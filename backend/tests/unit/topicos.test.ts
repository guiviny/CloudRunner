import { describe, expect, it } from 'vitest'
import { questoesDoCsv } from '../../src/modules/questoes/application/csv'
import { FabricaDeQuestoes } from '../../src/modules/questoes/domain/fabrica'
import { Questao } from '../../src/modules/questoes/domain/questao'
import { PESOS_DA_PROVA, TOPICOS, topicoOficial } from '../../src/modules/questoes/domain/topicos'

const criar = (topico: string) =>
  FabricaDeQuestoes.criar({ topico, enunciado: 'e', alternativas: [{ texto: 'x', correta: true }, { texto: 'y', correta: false }] })

it('reconhece cada tópico pelo próprio nome, sem dois parecidos', () => {
  expect(TOPICOS.map(topicoOficial)).toEqual([...TOPICOS])
})

it('os pesos somam 100', () => {
  expect(PESOS_DA_PROVA.reduce((soma, p) => soma + p.peso, 0)).toBe(100)
})

it('ignora maiúsculas, acentos e espaços a mais, e salva o nome oficial', () => {
  expect(topicoOficial('  SEGURANCA  e conformidade ')).toBe('Segurança e conformidade')
  expect(criar(' conceitos de NUVEM ').topico).toBe('Conceitos de nuvem')
})

it('recusa o que não está na lista', () => {
  for (const nome of ['', 'S3', 'Segurança', 'Computação']) expect(topicoOficial(nome)).toBeNull()
  expect(() => criar('S3')).toThrow(expect.objectContaining({ detalhes: ['o tópico "S3" não existe'] }))
})

// Os CSVs não são versionados, porque têm o gabarito do site. Estes testes só conferem os que existirem nesta máquina
describe('questões prontas para importar', () => {
  const arquivos = import.meta.glob<string>('../../seeds/*.csv', { query: '?raw', import: 'default', eager: true })
  const daProva = arquivos['../../seeds/questoes-clf-c02.csv']

  it('passam na mesma conferência do cadastro', () => {
    for (const csv of Object.values(arquivos)) for (const questao of questoesDoCsv(csv)) FabricaDeQuestoes.criar(questao)
  })

  it.skipIf(!daProva)('as 120 da CLF-C02 seguem os pesos e o formato da prova, sem repetir enunciado', () => {
    const questoes = questoesDoCsv(daProva!)
    expect(TOPICOS.map(t => questoes.filter(q => q.topico === t).length)).toEqual([29, 36, 41, 14])
    expect(new Set(questoes.map(q => Questao.chave(q.enunciado))).size).toBe(120)
    for (const { enunciado, alternativas, explicacao } of questoes) {
      const duas = /\(escolha (duas|dois)\)$/.test(enunciado)
      expect([alternativas.length, alternativas.filter(a => a.correta).length], enunciado).toEqual(duas ? [5, 2] : [4, 1])
      expect(explicacao, enunciado).not.toBe('')
    }
  })
})
