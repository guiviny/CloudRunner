import { z } from 'zod'

export const inteiro = z.number().int().nonnegative()
export const dataEmMs = (descricao: string) =>
  inteiro.meta({ description: `${descricao}, em milissegundos desde 1970 (como Date.now())` })

export const AlternativaResponse = z
  .strictObject({ id: z.string().meta({ examples: ['a'] }), texto: z.string() })
  .meta({ id: 'AlternativaResponse' })

export const QuestaoPublicaResponse = z
  .strictObject({
    id: inteiro,
    topico: z.string(),
    enunciado: z.string(),
    alternativas: z.array(AlternativaResponse).meta({ description: 'Já embaralhadas; mostre nesta ordem' }),
    quantidadeCorretas: inteiro.meta({ description: 'Acima de 1, a questão pede mais de uma resposta' }),
  })
  .meta({ id: 'QuestaoPublicaResponse' })
