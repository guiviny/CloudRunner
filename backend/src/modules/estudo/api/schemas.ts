import { z } from '@hono/zod-openapi'
import { listaDeTopicos, QuestaoPublicaSchema, RespostaSchema } from '../../questoes/api/schemas'
import { MAXIMO_DE_QUESTOES } from '../../questoes/domain/sorteio'

export const SorteioSchema = z.object({
  quantidade: z.coerce.number().int().openapi({ type: 'integer', param: { required: true }, description: `De 1 a ${MAXIMO_DE_QUESTOES}` }),
  topico: z
    .union([listaDeTopicos, z.string().min(1).max(100).transform(t => [t])])
    .default([])
    .openapi({ description: 'Pode repetir: ?topico=EC2&topico=S3. Sem ele, sorteia entre todos' }),
})

export const ResponderQuestaoSchema = RespostaSchema.openapi('ResponderQuestaoRequest')

export const QuestoesSorteadasSchema = z
  .strictObject({ questoes: z.array(QuestaoPublicaSchema) })
  .openapi('QuestoesSorteadasResponse', {
    description: 'Pode vir com menos questões do que o pedido, se não houver o bastante',
  })

export const CorrecaoSchema = z
  .strictObject({ acertou: z.boolean(), corretas: z.array(z.string()), explicacao: z.string() })
  .openapi('CorrecaoResponse')
