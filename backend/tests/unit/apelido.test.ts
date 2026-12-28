import { expect, it } from 'vitest'
import { Apelido } from '../../src/shared/domain/apelido'

it('valida o apelido e tira espaços sobrando', () => {
  for (const ruim of ['ab', 'x'.repeat(21), '<b>oi</b>', '']) expect(() => new Apelido(ruim)).toThrow()
  expect(new Apelido('  João   da Silva ').valor).toBe('João da Silva')
})

it('sugere apelidos válidos a partir do nome', () => {
  const sugerir = (nome: string) => Apelido.sugerir(nome).map(a => a.valor)
  expect(sugerir('João da Silva')[0]).toBe('João S.')
  expect(sugerir('Madonna')[0]).toBe('Madonna')
  expect(sugerir('Jô')[0]).toMatch(/^Jô \d{4}$/) // curto demais sozinho
  expect(sugerir('🚀 !!')).toEqual([])
  for (const nome of ['Wolfeschlegelsteinhausen Bergerdorff', 'Ana (Aninha) Lima'])
    for (const s of sugerir(nome)) expect(new Apelido(s).valor).toBe(s)
})
