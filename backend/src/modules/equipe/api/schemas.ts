import { z } from '@hono/zod-openapi'
import { dataEmMs, inteiro } from '../../../shared/api/schemas'

export const AdicionarAdminSchema = z
  .object({ email: z.string().trim().toLowerCase().pipe(z.email().max(254)) })
  .openapi('AdicionarAdminRequest')

export const AdminSchema = z
  .strictObject({
    id: inteiro,
    email: z.string(),
    apelido: z.string().nullable().openapi({ description: 'null enquanto a pessoa não tiver entrado no site' }),
    adicionadoEm: dataEmMs('Quando foi adicionado'),
  })
  .openapi('AdminResponse')

export const EquipeSchema = z
  .strictObject({
    donos: z.array(z.string()).openapi({ description: 'E-mails definidos na configuração; não podem ser removidos' }),
    admins: z.array(AdminSchema),
  })
  .openapi('EquipeResponse')
