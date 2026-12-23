import { z } from 'zod'
import { listaDeTopicos, alternativasMarcadas } from '#Api/Requests/CamposComuns'

export const SortearQuestoesRequest = z.object({
  quantidade: z.coerce.number().int(),
  // ?topico=EC2&topico=S3
  topico: z.preprocess(v => (v === undefined ? [] : Array.isArray(v) ? v : [v]), listaDeTopicos),
})

export const ResponderQuestaoRequest = z.object({ questaoId: z.number().int().positive(), alternativas: alternativasMarcadas })

export type SortearQuestoesRequest = z.infer<typeof SortearQuestoesRequest>
export type ResponderQuestaoRequest = z.infer<typeof ResponderQuestaoRequest>
