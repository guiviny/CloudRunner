import { z } from '@hono/zod-openapi'

export const inteiro = z.number().int().nonnegative()
export const dataEmMs = (descricao: string) =>
  inteiro.openapi({ description: `${descricao}, em milissegundos desde 1970 (como Date.now())` })

export const IdSchema = z.object({ id: z.coerce.number().int().positive() })
