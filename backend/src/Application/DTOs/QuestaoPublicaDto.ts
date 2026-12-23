import { embaralhar } from '#Domain/Common/Embaralhar'
import type { Alternativa, Questao } from '#Domain/Entities/Questao'

/** O que o aluno recebe: sem gabarito e sem explicação. */
export class QuestaoPublicaDto {
  private constructor(
    readonly id: number,
    readonly topico: string,
    readonly enunciado: string,
    readonly alternativas: Alternativa[],
    readonly quantidadeCorretas: number,
  ) {}

  static de(q: Questao): QuestaoPublicaDto {
    return new QuestaoPublicaDto(q.id, q.topico, q.enunciado, embaralhar(q.alternativas), q.corretas.length)
  }
}
