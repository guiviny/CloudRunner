import { expect, it } from 'vitest'
import { calcularDificuldade, calcularPercentualDeAcerto } from '../../src/modules/questoes/domain/dificuldade'

it('calcula a porcentagem de alunos que acertaram', () => {
  expect(calcularPercentualDeAcerto(5, 0)).toBe(0)
  expect(calcularPercentualDeAcerto(6, 2)).toBe(33)
  expect(calcularPercentualDeAcerto(100, 100)).toBe(100)
})

it('não calcula com poucos alunos', () => {
  expect(calcularPercentualDeAcerto(0, 0)).toBeNull()
  expect(calcularPercentualDeAcerto(4, 4)).toBeNull()
  expect(calcularDificuldade(null)).toBeNull()
})

it('classifica pela porcentagem', () => {
  expect([100, 70, 69, 40, 39, 0].map(calcularDificuldade)).toEqual(['facil', 'facil', 'media', 'media', 'dificil', 'dificil'])
})
