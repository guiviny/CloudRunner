import { expect, it } from 'vitest'
import { calcularDificuldade } from '../../src/modules/questoes/domain/dificuldade'

it('classifica pela porcentagem de alunos que acertaram', () => {
  expect(calcularDificuldade(100, 100)).toBe('facil')
  expect(calcularDificuldade(100, 70)).toBe('facil')
  expect(calcularDificuldade(100, 69)).toBe('media')
  expect(calcularDificuldade(100, 40)).toBe('media')
  expect(calcularDificuldade(100, 39)).toBe('dificil')
  expect(calcularDificuldade(5, 0)).toBe('dificil')
})

it('não classifica com poucos alunos', () => {
  expect(calcularDificuldade(0, 0)).toBeNull()
  expect(calcularDificuldade(4, 4)).toBeNull()
})
