export const DIFICULDADES = ['facil', 'media', 'dificil'] as const
export type Dificuldade = (typeof DIFICULDADES)[number]

/** Com menos alunos do que isso, a porcentagem ainda diz pouco. */
export const MINIMO_DE_ALUNOS = 5
/** Porcentagem de acerto a partir da qual a questão é fácil ou média. Abaixo da média, é difícil. */
const FACIL = 70
const MEDIA = 40

/** null enquanto poucos alunos tiverem respondido. */
export const calcularPercentualDeAcerto = (responderam: number, acertaram: number): number | null =>
  responderam < MINIMO_DE_ALUNOS ? null : Math.round((acertaram / responderam) * 100)

export function calcularDificuldade(percentualDeAcerto: number | null): Dificuldade | null {
  if (percentualDeAcerto === null) return null
  if (percentualDeAcerto >= FACIL) return 'facil'
  return percentualDeAcerto >= MEDIA ? 'media' : 'dificil'
}
