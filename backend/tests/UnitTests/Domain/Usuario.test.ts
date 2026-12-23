import { expect, it } from 'vitest'
import { Usuario } from '#Domain/Entities/Usuario'

it('valida o apelido e mantém o anterior se o novo for inválido', () => {
  const usuario = new Usuario('1', 'a@x.test', 'Antigo')
  for (const ruim of ['ab', 'x'.repeat(21), '<b>oi</b>', '']) expect(() => usuario.mudarApelido(ruim)).toThrow()
  expect(usuario.apelido).toBe('Antigo')
  usuario.mudarApelido('  João   da Silva ')
  expect(usuario.apelido).toBe('João da Silva')
})

it('sugere apelidos válidos a partir do nome', () => {
  expect(Usuario.sugerirApelidos('João da Silva')[0]).toBe('João S.')
  expect(Usuario.sugerirApelidos('Madonna')[0]).toBe('Madonna')
  expect(Usuario.sugerirApelidos('Jô')[0]).toMatch(/^Jô \d{4}$/) // curto demais sozinho
  expect(Usuario.sugerirApelidos('🚀 !!')).toEqual([])
  for (const nome of ['Wolfeschlegelsteinhausen Bergerdorff', 'Ana (Aninha) Lima'])
    for (const s of Usuario.sugerirApelidos(nome)) expect(() => new Usuario('1', 'a', 'x').mudarApelido(s)).not.toThrow()
})
