import { expect, it } from 'vitest'
import type { Dificuldade } from '../../src/modules/questoes/domain/dificuldade'
import { type Candidata, sortearIds } from '../../src/modules/questoes/domain/sorteio'

/** Cria `quantas` candidatas iguais, com ids em sequência. */
let proximo = 1
const criar = (topico: string, quantas: number, dificuldade: Dificuldade = 'media', respondida = false): Candidata[] =>
  Array.from({ length: quantas }, () => ({ id: proximo++, topico, dificuldade, respondida }))

type Opcoes = Parameters<typeof sortearIds>[2]
const sortear = (candidatas: Candidata[], quantidade: number, opcoes: Opcoes = {}) => {
  const ids = sortearIds(candidatas, quantidade, opcoes)
  expect(new Set(ids).size).toBe(ids.length)
  return ids.map(id => candidatas.find(c => c.id === id)!)
}
const contar = (sorteadas: Candidata[], campo: keyof Candidata) => {
  const conta: Record<string, number> = {}
  for (const c of sorteadas) conta[`${c[campo]}`] = (conta[`${c[campo]}`] ?? 0) + 1
  return conta
}

it('sem pesos, divide igualmente entre os tópicos, e os outros completam o que tem poucas', () => {
  expect(contar(sortear([...criar('A', 200), ...criar('B', 30), ...criar('C', 2)], 12), 'topico')).toEqual({ A: 5, B: 5, C: 2 })
})

it('com pesos, reparte por Sainte-Laguë, e quem não tem peso divide uma fila de peso 1', () => {
  const pesos = [['A', 24], ['B', 30], ['C', 34], ['D', 12]].map(([topico, peso]) => ({ topico: topico as string, peso: peso as number }))
  const todas = ['A', 'B', 'C', 'D'].flatMap(t => criar(t, 80))
  expect(contar(sortear(todas, 65, { pesos }), 'topico')).toEqual({ A: 16, B: 19, C: 22, D: 8 })
  const semPeso = [...criar('A', 50), ...criar('X', 50), ...criar('Y', 50)]
  expect(contar(sortear(semPeso, 12, { pesos: [{ topico: 'A', peso: 2 }] }), 'topico')).toEqual({ A: 8, X: 2, Y: 2 })
})

it('as inéditas vêm primeiro dentro da fila, mas os pesos valem antes', () => {
  const todas = [...criar('A', 3), ...criar('A', 20, 'media', true), ...criar('B', 20, 'media', true), ...criar('B', 1)]
  expect(contar(sortear(todas, 4), 'respondida')).toEqual({ false: 4 })
  const pesos = ['A', 'B'].map(topico => ({ topico, peso: 1 }))
  const sorteadas = sortear(todas, 6, { pesos })
  expect(contar(sorteadas, 'topico')).toEqual({ A: 3, B: 3 })
  expect(contar(sorteadas, 'respondida')).toEqual({ false: 4, true: 2 })
})

it('mistura as dificuldades em cada tópico, e as outras completam a que faltar', () => {
  const mistura = { facil: 5, media: 35, dificil: 60 }
  const topico = (t: string) => [...criar(t, 80, 'facil'), ...criar(t, 80, 'media'), ...criar(t, 80, 'dificil')]
  expect(contar(sortear([...topico('A'), ...topico('B')], 20, { mistura }), 'dificuldade')).toEqual({ facil: 1, media: 7, dificil: 12 })
  expect(contar(sortear([...criar('A', 30), ...criar('A', 2, 'dificil')], 10, { mistura }), 'dificuldade')).toEqual({ media: 8, dificil: 2 })
})

it('com pesos iguais, a mistura não desfaz a divisão entre tópicos de dificuldades opostas', () => {
  const pesos = ['A', 'B', 'A'].map(topico => ({ topico, peso: 1 })) // repetir um tópico não o favorece
  const todas = [...criar('A', 40, 'facil'), ...criar('B', 40, 'dificil')]
  for (const mistura of [{ facil: 50, media: 40, dificil: 10 }, { facil: 5, media: 35, dificil: 60 }])
    expect(contar(sortear(todas, 20, { pesos, mistura }), 'topico')).toEqual({ A: 10, B: 10 })
})

it('não favorece o tópico com mais questões nem a ordem do banco', () => {
  const todas = [...criar('A', 60), ...criar('B', 3)]
  const VEZES = 6000
  const vezes = new Map(todas.map(c => [c.id, 0]))
  for (let i = 0; i < VEZES; i++) for (const id of sortearIds(todas, 1, {})) vezes.set(id, vezes.get(id)! + 1)
  // Cada tópico sai em metade dos sorteios. A margem é de mais de 6 desvios-padrão
  const deB = todas.slice(60).map(c => vezes.get(c.id)!)
  expect(Math.abs(deB.reduce((a, b) => a + b) - VEZES / 2)).toBeLessThan(250)
  for (const n of deB) expect(Math.abs(n - VEZES / 6)).toBeLessThan(200)
  for (const c of todas.slice(0, 60)) expect(Math.abs(vezes.get(c.id)! - VEZES / 120)).toBeLessThan(45)
})

it('devolve o que houver quando faltam questões', () => {
  expect(sortearIds([], 5, {})).toEqual([])
  expect(sortear(criar('A', 3), 5)).toHaveLength(3)
})
