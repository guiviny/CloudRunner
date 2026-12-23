export interface Resultado {
  acertos: number
  total: number
  percentual: number
  pontos: number
  valeRanking: boolean
  topicos: { topico: string; acertos: number; total: number }[]
  questoes: { questaoId: number; acertou: boolean; marcadas: string[]; corretas: string[]; explicacao: string }[]
}
