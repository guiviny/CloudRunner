import { z } from '@hono/zod-openapi'
import { dataEmMs, inteiro } from '../../../shared/api/schemas'
import { listaDeTopicos, PercentualDeAcertoSchema, QuestaoPublicaSchema, RespostaSchema } from '../../questoes/api/schemas'
import { MAXIMO_DE_QUESTOES } from '../../questoes/domain/sorteio'

export const ProvaIdSchema = z.object({ id: z.string() })

export const IniciarProvaSchema = z
  .object({
    quantidade: z.number().int().openapi({ description: `De 1 a ${MAXIMO_DE_QUESTOES}` }),
    topicos: listaDeTopicos.default([]).openapi({ description: 'Vazio sorteia entre todos' }),
  })
  .openapi('IniciarProvaRequest')

export const FinalizarProvaSchema = z
  .object({
    respostas: z
      .array(RespostaSchema)
      .max(MAXIMO_DE_QUESTOES)
      .openapi({ description: 'Questões que faltarem contam como erradas' }),
  })
  .openapi('FinalizarProvaRequest')

export const ProvaIniciadaSchema = z
  .strictObject({ id: z.string(), expiraEm: dataEmMs('Fim do prazo'), questoes: z.array(QuestaoPublicaSchema) })
  .openapi('ProvaIniciadaResponse', {
    description: 'Pode vir com menos questões do que o pedido, se não houver o bastante',
  })

export const ResultadoSchema = z
  .strictObject({
    acertos: inteiro,
    total: inteiro,
    percentual: inteiro.max(100),
    pontos: inteiro,
    valeRanking: z.boolean().openapi({ description: 'Falso sem login, com menos de 10 questões, fora do prazo ou se outra prova já mostrou o gabarito' }),
    topicos: z.array(z.strictObject({ topico: z.string(), acertos: inteiro, total: inteiro })),
    questoes: z.array(
      z.strictObject({
        questaoId: inteiro,
        acertou: z.boolean(),
        marcadas: z.array(z.string()),
        corretas: z.array(z.string()),
        explicacao: z.string(),
        percentualDeAcerto: PercentualDeAcertoSchema,
      }),
    ).openapi({ description: 'O gabarito. Vazio se a prova foi iniciada sem login' }),
  })
  .openapi('ResultadoResponse')
