import { z } from 'zod'

export const AtualizarApelidoRequest = z.object({ apelido: z.string() })
