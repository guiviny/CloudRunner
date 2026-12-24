import type { UsaRanking } from './portas'

const POSICOES_NO_RANKING = 100

export const listarRanking = ({ ranking }: UsaRanking) => ranking.listar(POSICOES_NO_RANKING)
