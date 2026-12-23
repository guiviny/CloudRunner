import { z } from 'zod'
import { listaDeTopicos, alternativasMarcadas } from '#Api/Requests/CamposComuns'
import { MAXIMO_QUESTOES } from '#Domain/Constants/RegrasDaProva'

export const ProvaIdRequest = z.object({ id: z.string() })

export const IniciarProvaRequest = z
  .object({
    quantidade: z.number().int().meta({ description: `De 1 a ${MAXIMO_QUESTOES}` }),
    topicos: listaDeTopicos.default([]).meta({ description: 'Vazio sorteia entre todos' }),
  })
  .meta({ id: 'IniciarProvaRequest' })

export const FinalizarProvaRequest = z
  .object({
    respostas: z
      .array(z.object({ questaoId: z.number().int().positive(), alternativas: alternativasMarcadas }))
      .max(MAXIMO_QUESTOES)
      .meta({ description: 'Questões que faltarem contam como erradas' }),
  })
  .meta({ id: 'FinalizarProvaRequest' })

export type IniciarProvaRequest = z.infer<typeof IniciarProvaRequest>
export type FinalizarProvaRequest = z.infer<typeof FinalizarProvaRequest>
export type ProvaIdRequest = z.infer<typeof ProvaIdRequest>
