export interface PosicaoNoRanking {
  posicao: number
  apelido: string
  pontos: number
}

/** Recebe os primeiros, de quem tem mais pontos para quem tem menos. Empates dividem a posição, e a seguinte é pulada. */
export function posicionar(primeiros: Omit<PosicaoNoRanking, 'posicao'>[]): PosicaoNoRanking[] {
  let posicao = 0
  return primeiros.map(({ apelido, pontos }, i) => {
    if (pontos !== primeiros[i - 1]?.pontos) posicao = i + 1
    return { posicao, apelido, pontos }
  })
}
