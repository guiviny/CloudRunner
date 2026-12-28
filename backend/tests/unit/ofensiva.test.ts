import { describe, expect, it } from 'vitest'
import { calcularOfensiva, diaDeBrasilia } from '../../src/modules/ofensiva/domain/ofensiva'

const atividade = (dias: string[]) => dias.map(dia => ({ dia, respostas: 1 }))
const sequencias = (dias: string[], hoje: string) => {
  const { atual, recorde, respondeuHoje } = calcularOfensiva(atividade(dias), hoje)
  return { atual, recorde, respondeuHoje }
}

describe('dia de Brasília', () => {
  it('vira às 03:00 UTC', () => {
    expect(diaDeBrasilia(Date.parse('2026-12-27T02:59:59.999Z'))).toBe('2026-12-26')
    expect(diaDeBrasilia(Date.parse('2026-12-27T03:00:00Z'))).toBe('2026-12-27')
  })
})

describe('ofensiva', () => {
  const HOJE = '2026-12-27'

  it('sem atividade, tudo zerado', () => {
    expect(calcularOfensiva([], HOJE)).toEqual({ hoje: HOJE, atual: 0, recorde: 0, respondeuHoje: false, dias: [] })
  })

  it('começa em 1 no primeiro dia', () => {
    expect(sequencias([HOJE], HOJE)).toEqual({ atual: 1, recorde: 1, respondeuHoje: true })
  })

  it('continua valendo se a última atividade foi ontem', () => {
    expect(sequencias(['2026-12-25', '2026-12-26'], HOJE)).toEqual({ atual: 2, recorde: 2, respondeuHoje: false })
  })

  it('zera se a última atividade foi anteontem, sem perder o recorde', () => {
    expect(sequencias(['2026-12-24', '2026-12-25'], HOJE)).toEqual({ atual: 0, recorde: 2, respondeuHoje: false })
  })

  it('um buraco recomeça a contagem', () => {
    expect(sequencias(['2026-12-24', '2026-12-26', HOJE], HOJE)).toEqual({ atual: 2, recorde: 2, respondeuHoje: true })
  })

  it('o recorde pode ser maior que a sequência atual', () => {
    const dias = ['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-26', HOJE]
    expect(sequencias(dias, HOJE)).toEqual({ atual: 2, recorde: 3, respondeuHoje: true })
  })

  it.each([
    ['mês', ['2026-11-30', '2026-12-01'], 2],
    ['ano', ['2026-12-31', '2027-01-01'], 2],
    ['fevereiro bissexto', ['2028-02-28', '2028-02-29', '2028-03-01'], 3],
    ['fevereiro bissexto sem o dia 29', ['2028-02-28', '2028-03-01'], 1],
    ['fevereiro comum', ['2027-02-28', '2027-03-01'], 2],
  ])('atravessa a virada de %s', (_nome, dias, atual) => {
    expect(sequencias(dias, dias.at(-1)!).atual).toBe(atual)
  })

  it('o mapa traz 371 dias contando hoje, mas o recorde olha todo o histórico', () => {
    // 2025-12-22 é o primeiro dos 371 dias
    const r = calcularOfensiva(atividade(['2025-12-20', '2025-12-21', '2025-12-22', HOJE]), HOJE)
    expect(r.dias.map(d => d.dia)).toEqual(['2025-12-22', HOJE])
    expect(r).toMatchObject({ atual: 1, recorde: 3 })
  })
})
