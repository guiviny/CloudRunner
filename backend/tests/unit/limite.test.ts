import { expect, it } from 'vitest'
import { rede } from '../../src/shared/api/limite'

it('conta o endereço IPv4 inteiro e só o bloco /64 no IPv6', () => {
  expect(rede('203.0.113.7')).toBe('203.0.113.7')
  expect(rede('2001:db8:1:2:aaaa:bbbb:cccc:dddd')).toBe('2001:db8:1:2')
  expect(rede('2001:0DB8:0001:0002::1')).toBe('2001:db8:1:2')
  expect(rede('2001:db8::1')).toBe('2001:db8:0:0')
  expect(rede('::1')).toBe('0:0:0:0')
})
