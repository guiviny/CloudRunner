import { z } from '@hono/zod-openapi'
import { inteiro } from '../../../shared/api/schemas'

const dia = z.iso.date()

export const OfensivaSchema = z
  .strictObject({
    hoje: dia.openapi({ description: 'Dia de hoje no horário de Brasília' }),
    atual: inteiro.openapi({ description: 'Dias seguidos com atividade, até hoje ou, se hoje ainda não houve, até ontem' }),
    recorde: inteiro.openapi({ description: 'Maior sequência de todo o histórico' }),
    respondeuHoje: z.boolean(),
    dias: z
      .array(z.strictObject({ dia, respostas: inteiro.openapi({ description: 'Questões respondidas, sem as em branco' }) }))
      .openapi({ description: 'Só os dias com atividade, em ordem crescente, dos últimos 371 dias contando hoje' }),
  })
  .openapi('OfensivaResponse')
