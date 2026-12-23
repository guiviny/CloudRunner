export const MAXIMO_QUESTOES = 65
/** Provas menores servem para treinar, mas não pontuam no ranking. */
export const MINIMO_PARA_RANKING = 10
export const PONTOS_POR_ACERTO = 10
/** Ritmo de prova de certificação: 65 questões em 90 minutos. */
export const MS_POR_QUESTAO = (90 * 60_000) / 65
/** Folga para o envio chegar quando o tempo acaba. */
export const TOLERANCIA_MS = 30_000
