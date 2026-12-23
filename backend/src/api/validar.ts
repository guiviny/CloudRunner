import { zValidator } from '@hono/zod-validator'
import type { ValidationTargets } from 'hono'
import { z } from 'zod'
import { ErroDeNegocio } from '../domain/erros'

z.config(z.locales.pt())

export function validar<A extends keyof ValidationTargets, S extends z.ZodType>(alvo: A, schema: S) {
  return zValidator(alvo, schema, r => {
    if (!r.success)
      throw new ErroDeNegocio(
        'invalido',
        'Dados inválidos',
        r.error.issues.map(i => `${i.path.join('.') || 'corpo'}: ${i.message}`),
      )
  })
}

export const topicos = z.array(z.string().min(1).max(100)).max(50)
export const alternativas = z.array(z.string().length(1)).max(6)
export const idNumerico = z.object({ id: z.coerce.number().int().positive() })
