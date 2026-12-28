import type { Mistura } from '../../questoes/domain/sorteio'

export const NIVEIS = ['iniciante', 'intermediario', 'avancado', 'especialista'] as const
export type Nivel = (typeof NIVEIS)[number]

/** Quantas provas contam para o nível, das mais recentes para as mais antigas. */
export const PROVAS_PARA_O_NIVEL = 5

/** Porcentagem de acerto em que cada nível começa. */
const INICIO: Record<Nivel, number> = { iniciante: 0, intermediario: 50, avancado: 70, especialista: 85 }

/** Quanto mais o aluno acerta, mais questões difíceis recebe. Em porcentagem da prova. */
export const MISTURA_DO_NIVEL: Record<Nivel, Mistura> = {
  iniciante: { facil: 50, media: 40, dificil: 10 },
  intermediario: { facil: 30, media: 45, dificil: 25 },
  avancado: { facil: 15, media: 45, dificil: 40 },
  especialista: { facil: 5, media: 35, dificil: 60 },
}

/** null enquanto o aluno não tiver nenhuma prova que conte. */
export function nivelPeloAcerto({ acertos, total }: { acertos: number; total: number }): Nivel | null {
  if (!total) return null
  const percentual = Math.round((acertos / total) * 100)
  return NIVEIS.findLast(n => percentual >= INICIO[n])!
}
