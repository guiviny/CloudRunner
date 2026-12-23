import { z } from 'zod'

export const AtualizarApelidoRequest = z.object({ apelido: z.string() })

export type AtualizarApelidoRequest = z.infer<typeof AtualizarApelidoRequest>
