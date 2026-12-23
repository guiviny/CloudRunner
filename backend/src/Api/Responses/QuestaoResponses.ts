import { z } from 'zod'
import { AlternativaResponse, inteiro } from '#Api/Responses/CamposComuns'

export const PaginaDeQuestoesResponse = z
  .strictObject({
    questoes: z.array(
      z.strictObject({
        id: inteiro,
        topico: z.string(),
        enunciado: z.string(),
        alternativas: z.array(AlternativaResponse),
        corretas: z.array(z.string()),
        explicacao: z.string(),
        autor: z.string().nullable().describe('Apelido de quem salvou esta versão; null se desconhecido'),
      }),
    ),
    total: inteiro,
    pagina: inteiro,
    paginas: inteiro,
  })
  .meta({ id: 'PaginaDeQuestoesResponse' })

export const QuestaoSalvaResponse = z.strictObject({ id: inteiro }).meta({ id: 'QuestaoSalvaResponse' })

export const ImportacaoResponse = z.strictObject({ importadas: inteiro }).meta({ id: 'ImportacaoResponse' })
