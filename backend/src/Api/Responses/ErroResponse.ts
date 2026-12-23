import { z } from 'zod'

export const ErroResponse = z
  .strictObject({
    erro: z.strictObject({
      codigo: z.string().meta({ examples: ['invalido', 'nao_autenticado', 'proibido', 'nao_encontrado', 'conflito'] }),
      mensagem: z.string().meta({ description: 'Texto pronto para mostrar à pessoa' }),
      detalhes: z.array(z.string()).optional().meta({ description: 'Um item por problema, em erros de validação' }),
    }),
  })
  .meta({ id: 'ErroResponse' })
