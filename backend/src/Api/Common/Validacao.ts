import { zValidator } from '@hono/zod-validator'
import type { ValidationTargets } from 'hono'
import { z } from 'zod'
import { ErroDeNegocio } from '#Domain/Exceptions/ErroDeNegocio'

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
