import { z } from 'zod'

export const AtualizarApelidoRequest = z.object({ apelido: z.string() }).meta({ id: 'AtualizarApelidoRequest' })

export type AtualizarApelidoRequest = z.infer<typeof AtualizarApelidoRequest>
