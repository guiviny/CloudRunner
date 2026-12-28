import type { QuestaoParaAluno } from '../../questoes/domain/questao'

/** Questão que o aluno marcou para rever, sem gabarito e sem explicação. */
export type QuestaoFavorita = Pick<QuestaoParaAluno, 'id' | 'topico' | 'enunciado'>
