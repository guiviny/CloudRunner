import { z } from 'zod'

export const ListarQuestoesRequest = z.object({ pagina: z.coerce.number().int().positive().default(1), topico: z.string().optional() })

export const SalvarQuestaoRequest = z.object({
  topico: z.string().max(100),
  enunciado: z.string().max(5000),
  alternativas: z.array(z.object({ texto: z.string().max(1000), correta: z.boolean() })),
  explicacao: z.string().max(5000).optional(),
}).meta({ id: 'SalvarQuestaoRequest' })

export type ListarQuestoesRequest = z.infer<typeof ListarQuestoesRequest>
export type SalvarQuestaoRequest = z.infer<typeof SalvarQuestaoRequest>
