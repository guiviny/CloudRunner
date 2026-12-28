import { expect, it } from 'vitest'
import { posicionar } from '../../src/modules/ranking/domain/ranking'

it('empates dividem a posição, e a seguinte é pulada', () => {
  const pontos = [90, 90, 50, 40, 40, 40, 10]
  expect(posicionar(pontos.map(p => ({ apelido: 'x', pontos: p }))).map(p => p.posicao)).toEqual([1, 1, 3, 4, 4, 4, 7])
  expect(posicionar([])).toEqual([])
})
