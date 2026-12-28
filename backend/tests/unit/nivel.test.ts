import { expect, it } from 'vitest'
import { MISTURA_DO_NIVEL, NIVEIS, nivelPeloAcerto } from '../../src/modules/provas/domain/nivel'

it('acha o nível pela porcentagem de acerto, arredondada', () => {
  const nivel = (acertos: number, total = 100) => nivelPeloAcerto({ acertos, total })
  expect([0, 49, 50, 69, 70, 84, 85, 100].map(a => nivel(a))).toEqual([
    'iniciante', 'iniciante', 'intermediario', 'intermediario', 'avancado', 'avancado', 'especialista', 'especialista',
  ])
  expect([nivel(99, 200), nivel(98, 200)]).toEqual(['intermediario', 'iniciante']) // 49,5% e 49%
})

it('não tem nível sem provas', () => expect(nivelPeloAcerto({ acertos: 0, total: 0 })).toBeNull())

it('cada mistura soma 100, e as difíceis aumentam com o nível', () => {
  const misturas = NIVEIS.map(n => MISTURA_DO_NIVEL[n])
  for (const { facil, media, dificil } of misturas) expect(facil + media + dificil).toBe(100)
  const dificeis = misturas.map(m => m.dificil)
  expect(dificeis).toEqual([...new Set(dificeis)].sort((a, b) => a - b))
})
