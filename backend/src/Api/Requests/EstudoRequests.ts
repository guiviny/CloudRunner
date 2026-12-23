import { z } from 'zod'
import { listaDeTopicos, alternativasMarcadas } from '#Api/Requests/CamposComuns'
import { MAXIMO_QUESTOES } from '#Domain/Constants/RegrasDaProva'

export const SortearQuestoesRequest = z.object({
  quantidade: z.coerce.number().int().meta({ description: `De 1 a ${MAXIMO_QUESTOES}` }),
  topico: z
    .union([listaDeTopicos, z.string().min(1).max(100).transform(t => [t])])
    .default([])
    .meta({ description: 'Pode repetir: ?topico=EC2&topico=S3. Sem ele, sorteia entre todos' }),
})

export const ResponderQuestaoRequest = z
  .object({ questaoId: z.number().int().positive(), alternativas: alternativasMarcadas })
  .meta({ id: 'ResponderQuestaoRequest' })

export type SortearQuestoesRequest = z.infer<typeof SortearQuestoesRequest>
export type ResponderQuestaoRequest = z.infer<typeof ResponderQuestaoRequest>
