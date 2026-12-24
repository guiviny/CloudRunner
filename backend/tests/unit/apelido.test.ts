import { expect, it } from 'vitest'
import { sugerirApelidos, validarApelido } from '../../src/shared/domain/apelido'

it('valida o apelido e tira espaços sobrando', () => {
  for (const ruim of ['ab', 'x'.repeat(21), '<b>oi</b>', '']) expect(() => validarApelido(ruim)).toThrow()
  expect(validarApelido('  João   da Silva ')).toBe('João da Silva')
})

it('sugere apelidos válidos a partir do nome', () => {
  expect(sugerirApelidos('João da Silva')[0]).toBe('João S.')
  expect(sugerirApelidos('Madonna')[0]).toBe('Madonna')
  expect(sugerirApelidos('Jô')[0]).toMatch(/^Jô \d{4}$/) // curto demais sozinho
  expect(sugerirApelidos('🚀 !!')).toEqual([])
  for (const nome of ['Wolfeschlegelsteinhausen Bergerdorff', 'Ana (Aninha) Lima'])
    for (const s of sugerirApelidos(nome)) expect(validarApelido(s)).toBe(s)
})
