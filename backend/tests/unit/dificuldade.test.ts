import { expect, it } from 'vitest'
import { Desempenho } from '../../src/modules/questoes/domain/dificuldade'

it('calcula a porcentagem de alunos que acertaram', () => {
  expect(new Desempenho(5, 0).percentualDeAcerto).toBe(0)
  expect(new Desempenho(6, 2).percentualDeAcerto).toBe(33)
  expect(new Desempenho(100, 100).percentualDeAcerto).toBe(100)
})

it('não calcula com poucos alunos', () => {
  expect(new Desempenho(0, 0).percentualDeAcerto).toBeNull()
  expect(new Desempenho(2, 2).percentualDeAcerto).toBeNull()
  expect(new Desempenho(3, 3).percentualDeAcerto).toBe(100)
})

it('toda questão é média até alunos suficientes responderem', () => {
  expect([[0, 0], [2, 2], [2, 0]].map(([r, a]) => new Desempenho(r!, a!).dificuldade)).toEqual(['media', 'media', 'media'])
  expect([3, 2, 1, 0].map(acertaram => new Desempenho(3, acertaram).dificuldade)).toEqual(['facil', 'media', 'dificil', 'dificil'])
})

it('classifica pela porcentagem', () => {
  expect([100, 70, 69, 40, 39, 0].map(acertaram => new Desempenho(100, acertaram).dificuldade)).toEqual(['facil', 'facil', 'media', 'media', 'dificil', 'dificil'])
})
