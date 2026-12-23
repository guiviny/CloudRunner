import { expect, it } from 'vitest'
import { validarApelido } from '#Domain/Entities/Usuario'

it('valida apelido', () => {
  expect(validarApelido('  João   da Silva ')).toBe('João da Silva')
  for (const ruim of ['ab', 'x'.repeat(21), '<b>oi</b>', '']) expect(() => validarApelido(ruim)).toThrow()
})
