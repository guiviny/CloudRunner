import { z } from '@hono/zod-openapi'
import { inteiro } from '../../../shared/api/schemas'

export const RankingSchema = z
  .strictObject({
    ranking: z.array(
      z.strictObject({
        posicao: inteiro.openapi({ description: 'Empates têm a mesma posição' }),
        apelido: z.string(),
        pontos: inteiro.openapi({ description: 'Soma da melhor prova de cada dia' }),
      }),
    ),
  })
  .openapi('RankingResponse')
