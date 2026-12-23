import { z } from 'zod'
import { listaDeTopicos, alternativasMarcadas } from '#Api/Requests/CamposComuns'
import { MAXIMO_QUESTOES } from '#Domain/Constants/RegrasDaProva'

export const IniciarProvaRequest = z.object({ quantidade: z.number().int(), topicos: listaDeTopicos.default([]) })

export const FinalizarProvaRequest = z.object({
  respostas: z.array(z.object({ questaoId: z.number().int().positive(), alternativas: alternativasMarcadas })).max(MAXIMO_QUESTOES),
})
