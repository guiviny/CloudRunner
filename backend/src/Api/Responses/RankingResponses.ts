import { z } from 'zod'
import { inteiro } from '#Api/Responses/CamposComuns'

export const RankingResponse = z
  .strictObject({
    ranking: z.array(
      z.strictObject({
        posicao: inteiro.meta({ description: 'Empates têm a mesma posição' }),
        apelido: z.string(),
        pontos: inteiro.meta({ description: 'Soma da melhor prova de cada dia' }),
      }),
    ),
  })
  .meta({ id: 'RankingResponse' })
