import { z } from '@hono/zod-openapi'
import { dataEmMs, inteiro } from '../../../shared/api/schemas'
import { NIVEIS, PROVAS_PARA_O_NIVEL } from '../../provas/domain/nivel'

export const AtualizarApelidoSchema = z.object({ apelido: z.string() }).openapi('AtualizarApelidoRequest')

export const ContaSchema = z
  .strictObject({
    email: z.string(),
    apelido: z.string(),
    admin: z.boolean().openapi({ description: 'Pode cadastrar questões' }),
    dono: z.boolean().openapi({ description: 'Também pode gerenciar a equipe' }),
    nivel: z.enum(NIVEIS).nullable().openapi({
      description: `Pelo acerto nas últimas ${PROVAS_PARA_O_NIVEL} provas que valeram para o ranking; null se não houver nenhuma. Quanto maior, mais questões difíceis na prova`,
    }),
  })
  .openapi('ContaResponse')

export const ApelidoSchema = z.strictObject({ apelido: z.string() }).openapi('ApelidoResponse')

export const HistoricoSchema = z
  .strictObject({
    provas: z.array(
      z.strictObject({
        id: z.string(),
        finalizadaEm: dataEmMs('Quando foi entregue'),
        acertos: inteiro,
        total: inteiro,
        pontos: inteiro,
        valeRanking: z.boolean(),
      }),
    ),
  })
  .openapi('HistoricoResponse')
