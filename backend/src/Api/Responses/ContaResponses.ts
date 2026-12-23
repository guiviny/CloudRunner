import { z } from 'zod'
import { dataEmMs, inteiro } from '#Api/Responses/CamposComuns'

export const ContaResponse = z
  .strictObject({
    email: z.string(),
    apelido: z.string(),
    admin: z.boolean().describe('Pode cadastrar questões'),
    dono: z.boolean().describe('Também pode gerenciar a equipe'),
  })
  .meta({ id: 'ContaResponse' })

export const ApelidoResponse = z.strictObject({ apelido: z.string() }).meta({ id: 'ApelidoResponse' })

export const HistoricoResponse = z
  .strictObject({
    provas: z.array(
      z.strictObject({
        id: z.string(),
        finalizadaEm: dataEmMs('Quando foi entregue'),
        acertos: inteiro,
        total: inteiro,
        pontos: inteiro,
        valeRanking: z.boolean(),
      }),
    ),
  })
  .meta({ id: 'HistoricoResponse' })
