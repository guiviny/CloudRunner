import { z } from 'zod'

export const listaDeTopicos = z.array(z.string().min(1).max(100)).max(50)
export const alternativasMarcadas = z.array(z.string().length(1)).max(6)
export const IdRequest = z.object({ id: z.coerce.number().int().positive() })

export type IdRequest = z.infer<typeof IdRequest>
