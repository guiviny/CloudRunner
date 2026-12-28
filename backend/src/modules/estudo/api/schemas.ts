import { z } from '@hono/zod-openapi'
import { inteiro } from '../../../shared/api/schemas'
import { listaDeTopicos, QuestaoPublicaSchema, RespostaSchema } from '../../questoes/api/schemas'
import { DIFICULDADES } from '../../questoes/domain/dificuldade'
import { MAXIMO_DE_QUESTOES, SITUACOES } from '../../questoes/domain/sorteio'

export const SorteioSchema = z.object({
  quantidade: z.coerce.number().int().openapi({ type: 'integer', param: { required: true }, description: `De 1 a ${MAXIMO_DE_QUESTOES}` }),
  topico: z
    .union([listaDeTopicos, z.string().min(1).max(100).transform(t => [t])])
    .default([])
    .openapi({ description: 'Pode repetir: ?topico=EC2&topico=S3. Sem ele, sorteia entre todos' }),
  dificuldade: z
    .union([z.array(z.enum(DIFICULDADES)).max(DIFICULDADES.length), z.enum(DIFICULDADES).transform(d => [d])])
    .default([])
    .openapi({ description: 'Pode repetir. As questões com poucas respostas contam como media' }),
  apenas: z
    .enum(SITUACOES)
    .optional()
    .openapi({
      description: 'Exige login. erradas: a última resposta do aluno foi errada; ineditas: ele nunca respondeu; favoritas: ele marcou',
    }),
})

export const ResponderQuestaoSchema = RespostaSchema.openapi('ResponderQuestaoRequest')

export const QuestoesSorteadasSchema = z
  .strictObject({ questoes: z.array(QuestaoPublicaSchema) })
  .openapi('QuestoesSorteadasResponse', {
    description: 'Pode vir com menos questões do que o pedido, se não houver o bastante',
  })

export const QuestoesErradasSchema = z
  .strictObject({ questoes: z.array(QuestaoPublicaSchema), total: inteiro, pagina: inteiro, paginas: inteiro })
  .openapi('QuestoesErradasResponse')

export const AcertoPorTopicoSchema = z
  .strictObject({
    topicos: z
      .array(
        z.strictObject({
          topico: z.string(),
          questoes: inteiro.openapi({ description: 'Questões ativas do tópico, respondidas ou não' }),
          respondidas: inteiro.openapi({ description: 'Questões ativas que o aluno já respondeu, sem as em branco' }),
          acertos: inteiro.openapi({ description: 'Das respondidas, as que ele acertou na última vez' }),
          percentual: inteiro.nullable().openapi({ description: 'De 0 a 100, ou null se ele ainda não respondeu nenhuma' }),
        }),
      )
      .openapi({ description: 'Todos os tópicos com questões ativas. Os sem respostas vêm no fim' }),
  })
  .openapi('AcertoPorTopicoResponse')

export const CorrecaoSchema = z
  .strictObject({ acertou: z.boolean(), corretas: z.array(z.string()), explicacao: z.string() })
  .openapi('CorrecaoResponse')
