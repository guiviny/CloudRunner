export const DIFICULDADES = ['facil', 'media', 'dificil'] as const
export type Dificuldade = (typeof DIFICULDADES)[number]

/** Com menos alunos do que isso, a porcentagem ainda diz pouco, e a questão conta como média. */
export const MINIMO_DE_ALUNOS = 3
/** Porcentagens de acerto, já arredondadas, de cada dificuldade. Os dois limites fazem parte da faixa. */
export const FAIXAS: Record<Dificuldade, { minimo: number; maximo: number }> = {
  facil: { minimo: 70, maximo: 100 },
  media: { minimo: 40, maximo: 69 },
  dificil: { minimo: 0, maximo: 39 },
}

/** Como os alunos se saem em uma questão. */
export class Desempenho {
  constructor(
    private readonly responderam: number,
    private readonly acertaram: number,
  ) {}

  /** De 0 a 100, ou null enquanto poucos alunos tiverem respondido. */
  get percentualDeAcerto(): number | null {
    return this.responderam < MINIMO_DE_ALUNOS ? null : Math.round((this.acertaram / this.responderam) * 100)
  }

  /** Toda questão começa média: são as respostas dos alunos que a mudam. */
  get dificuldade(): Dificuldade {
    const percentual = this.percentualDeAcerto
    if (percentual === null) return 'media'
    return DIFICULDADES.find(d => percentual >= FAIXAS[d].minimo && percentual <= FAIXAS[d].maximo)!
  }
}
