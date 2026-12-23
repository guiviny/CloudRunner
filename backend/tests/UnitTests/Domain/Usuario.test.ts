import { expect, it } from 'vitest'
import { Usuario } from '#Domain/Entities/Usuario'

it('valida o apelido e mantém o anterior se o novo for inválido', () => {
  const usuario = new Usuario('1', 'a@x.test', 'Antigo')
  for (const ruim of ['ab', 'x'.repeat(21), '<b>oi</b>', '']) expect(() => usuario.mudarApelido(ruim)).toThrow()
  expect(usuario.apelido).toBe('Antigo')
  usuario.mudarApelido('  João   da Silva ')
  expect(usuario.apelido).toBe('João da Silva')
})
