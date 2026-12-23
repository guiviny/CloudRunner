import { z } from 'zod'

export const AdicionarAdminRequest = z
  .object({ email: z.string().trim().pipe(z.email().max(254)) })
  .meta({ id: 'AdicionarAdminRequest' })

export type AdicionarAdminRequest = z.infer<typeof AdicionarAdminRequest>
