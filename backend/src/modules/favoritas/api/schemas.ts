import { z } from '@hono/zod-openapi'
import { inteiro } from '../../../shared/api/schemas'

export const FavoritasSchema = z
  .strictObject({
    questoes: z
      .array(z.strictObject({ id: inteiro, topico: z.string(), enunciado: z.string() }))
      .openapi({ description: 'Das marcadas por último para as primeiras' }),
  })
  .openapi('FavoritasResponse')
