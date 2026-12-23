import { z } from 'zod'
import { dataEmMs, inteiro, QuestaoPublicaResponse } from '#Api/Responses/CamposComuns'

export const ProvaIniciadaResponse = z
  .strictObject({
    id: z.string(),
    expiraEm: dataEmMs('Fim do prazo'),
    questoes: z.array(QuestaoPublicaResponse),
  })
  .meta({ id: 'ProvaIniciadaResponse', description: 'Pode vir com menos questões do que o pedido, se não houver o bastante' })

export const ResultadoResponse = z
  .strictObject({
    acertos: inteiro,
    total: inteiro,
    percentual: inteiro.max(100),
    pontos: inteiro,
    valeRanking: z.boolean().meta({ description: 'Falso sem login, com menos de 10 questões ou fora do prazo' }),
    topicos: z.array(z.strictObject({ topico: z.string(), acertos: inteiro, total: inteiro })),
    questoes: z.array(
      z.strictObject({
        questaoId: inteiro,
        acertou: z.boolean(),
        marcadas: z.array(z.string()),
        corretas: z.array(z.string()),
        explicacao: z.string(),
      }),
    ),
  })
  .meta({ id: 'ResultadoResponse' })
