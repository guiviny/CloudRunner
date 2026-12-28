/** Questões do tópico que o aluno respondeu, cada uma contada uma vez, pela resposta mais recente. */
export interface RespostasNoTopico {
  topico: string
  /** Quantas questões ativas o tópico tem, respondidas ou não. */
  questoes: number
  respondidas: number
  acertos: number
}

export interface AcertoNoTopico extends RespostasNoTopico {
  /** De 0 a 100, ou null se o aluno ainda não respondeu nada do tópico. */
  percentual: number | null
}

const comPercentual = (t: RespostasNoTopico): AcertoNoTopico => ({
  ...t,
  percentual: t.respondidas ? Math.round((t.acertos / t.respondidas) * 100) : null,
})

/** Os sem resposta ficam no fim: não dá para dizer que o aluno vai mal neles. */
const posicao = ({ percentual }: AcertoNoTopico) => percentual ?? Infinity

/** Primeiro, os tópicos que mais pedem estudo. No empate, o que tem mais respostas diz mais sobre o aluno. */
export const ordenarPorNecessidade = (topicos: RespostasNoTopico[]): AcertoNoTopico[] =>
  topicos.map(comPercentual).sort((a, b) => {
    const [pa, pb] = [posicao(a), posicao(b)]
    if (pa !== pb) return pa - pb
    return b.respondidas - a.respondidas || a.topico.localeCompare(b.topico, 'pt-BR')
  })
