import { z } from 'zod'
import { dataEmMs, inteiro } from '#Api/Responses/CamposComuns'

export const AdminResponse = z
  .strictObject({
    id: inteiro,
    email: z.string(),
    apelido: z.string().nullable().describe('null enquanto a pessoa não tiver entrado no site'),
    adicionadoEm: dataEmMs('Quando foi adicionado'),
  })
  .meta({ id: 'AdminResponse' })

export const EquipeResponse = z
  .strictObject({
    donos: z.array(z.string()).describe('E-mails definidos na configuração; não podem ser removidos'),
    admins: z.array(AdminResponse),
  })
  .meta({ id: 'EquipeResponse' })
