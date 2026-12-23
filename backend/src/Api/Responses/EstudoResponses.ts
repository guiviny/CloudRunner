import { z } from 'zod'
import { inteiro, QuestaoPublicaResponse } from '#Api/Responses/CamposComuns'

export const TopicosResponse = z
  .strictObject({ topicos: z.array(z.strictObject({ topico: z.string(), questoes: inteiro })) })
  .meta({ id: 'TopicosResponse' })

export const QuestoesSorteadasResponse = z
  .strictObject({ questoes: z.array(QuestaoPublicaResponse) })
  .meta({ id: 'QuestoesSorteadasResponse', description: 'Pode vir com menos questões do que o pedido, se não houver o bastante' })

export const CorrecaoResponse = z
  .strictObject({ acertou: z.boolean(), corretas: z.array(z.string()), explicacao: z.string() })
  .meta({ id: 'CorrecaoResponse' })
