export const DIFICULDADES = ['facil', 'media', 'dificil'] as const
export type Dificuldade = (typeof DIFICULDADES)[number]

/** Com menos alunos do que isso, a porcentagem ainda diz pouco. */
export const MINIMO_DE_ALUNOS = 5
/** Porcentagem de acerto a partir da qual a questão é fácil ou média. Abaixo da média, é difícil. */
const FACIL = 70
const MEDIA = 40

/** null enquanto poucos alunos tiverem respondido. */
export function calcularDificuldade(responderam: number, acertaram: number): Dificuldade | null {
  if (responderam < MINIMO_DE_ALUNOS) return null
  const porcentagem = (acertaram / responderam) * 100
  if (porcentagem >= FACIL) return 'facil'
  return porcentagem >= MEDIA ? 'media' : 'dificil'
}
