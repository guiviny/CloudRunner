import { embaralhar } from '#Domain/Common/Embaralhar'
import type { Alternativa, Questao } from '#Domain/Entities/Questao'

/** O que o aluno recebe: sem gabarito e sem explicação. */
export interface QuestaoPublica {
  id: number
  topico: string
  enunciado: string
  alternativas: Alternativa[]
  quantidadeCorretas: number
}

export function ocultarGabarito(q: Questao): QuestaoPublica {
  return {
    id: q.id,
    topico: q.topico,
    enunciado: q.enunciado,
    alternativas: embaralhar(q.alternativas),
    quantidadeCorretas: q.corretas.length,
  }
}
